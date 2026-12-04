package com.seatflow.library_backend;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Component
public class DataSeeder implements CommandLineRunner {

    private final LibraryBranchRepository branchRepo;
    private final ShiftConfigRepository shiftRepo;
    private final StaffUserRepository staffRepo;
    private final SeatBookingRepository bookingRepo;
    private final PaymentRecordRepository paymentRepo;
    private final PasswordConfig passwordConfig;

    public DataSeeder(
            LibraryBranchRepository branchRepo,
            ShiftConfigRepository shiftRepo,
            StaffUserRepository staffRepo,
            SeatBookingRepository bookingRepo,
            PaymentRecordRepository paymentRepo,
            PasswordConfig passwordConfig
    ) {
        this.branchRepo = branchRepo;
        this.shiftRepo = shiftRepo;
        this.staffRepo = staffRepo;
        this.bookingRepo = bookingRepo;
        this.paymentRepo = paymentRepo;
        this.passwordConfig = passwordConfig;
    }

    private String ensureHashed(String rawOrHash) {
        if (rawOrHash == null) return passwordConfig.encoder().encode("admin123");
        if (rawOrHash.startsWith("$2a$") || rawOrHash.startsWith("$2b$")) return rawOrHash;
        return passwordConfig.encoder().encode(rawOrHash);
    }

    @Override
    public void run(String... args) {
        LibraryBranch mainBranch;
        if (branchRepo.count() == 0) {
            mainBranch = new LibraryBranch();
            mainBranch.setName("Main Branch — Central Hall");
            mainBranch.setAddress("2nd Floor, Vidya Complex, Main Road");
            mainBranch.setTotalSeats(30);
            mainBranch.setUpiId("seatflow.library@okaxis");
            mainBranch.setWifiSsid("SeatFlow_Study_5G");
            mainBranch.setWifiPassword("Focus@2026");
            mainBranch.setNoticeMessage("Pin-drop silence maintained in study hall. Renew seats before expiry to keep your preferred desk.");
            mainBranch.setSeatCategoriesJson("{}");
            mainBranch = branchRepo.save(mainBranch);
        } else {
            mainBranch = branchRepo.findAll().get(0);
        }

        Long branchId = mainBranch.getId();
        if (shiftRepo.findByBranchIdOrderByIdAsc(branchId).isEmpty()) {
            shiftRepo.save(new ShiftConfig(branchId, "MORNING", "Morning", "6 AM – 2 PM", 500, false));
            shiftRepo.save(new ShiftConfig(branchId, "EVENING", "Evening", "2 PM – 10 PM", 500, false));
            shiftRepo.save(new ShiftConfig(branchId, "FULL_DAY", "Full Day", "6 AM – 10 PM", 900, true));
        }

        if (staffRepo.findByUsername("admin").isEmpty()) {
            staffRepo.save(new StaffUser("admin", ensureHashed("admin123"), "Library Owner", "OWNER", branchId));
        }
        if (staffRepo.findByUsername("staff").isEmpty()) {
            staffRepo.save(new StaffUser("staff", ensureHashed("staff123"), "Front Desk Manager", "STAFF", branchId));
        }

        // Migrate any existing plaintext passwords to BCrypt
        for (StaffUser u : staffRepo.findAll()) {
            if (u.getPassword() != null && !u.getPassword().startsWith("$2a$") && !u.getPassword().startsWith("$2b$")) {
                u.setPassword(passwordConfig.encoder().encode(u.getPassword()));
                staffRepo.save(u);
            }
        }

        // Backfill legacy bookings
        List<SeatBooking> bookings = bookingRepo.findAll();
        for (SeatBooking b : bookings) {
            boolean changed = false;
            if (b.getBranchId() == null) {
                b.setBranchId(branchId);
                changed = true;
            }
            if (b.getActive() == null) {
                b.setActive(true);
                changed = true;
            }
            if (b.getPaidAmount() == null) {
                int net = (b.getFeeAmount() != null ? b.getFeeAmount() : 500);
                b.setPaidAmount(b.isFeePaid() ? net : 0);
                changed = true;
            }
            if (b.getCheckinToken() == null || b.getCheckinToken().isBlank()) {
                b.setCheckinToken("SF-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
                changed = true;
            }
            if (b.getPaymentMode() == null) {
                b.setPaymentMode(b.isFeePaid() ? "CASH" : "PENDING");
                changed = true;
            }
            if (b.getSeatType() == null) {
                b.setSeatType("STANDARD");
                changed = true;
            }
            if (b.getJoinedDate() == null) {
                b.setJoinedDate(LocalDate.now());
                changed = true;
            }
            if (changed) {
                bookingRepo.save(b);
            }
            if (b.isFeePaid() && paymentRepo.findByBookingIdOrderByPaidAtDesc(b.getId()).isEmpty()) {
                PaymentRecord pr = new PaymentRecord();
                pr.setBranchId(b.getBranchId());
                pr.setBookingId(b.getId());
                pr.setStudentName(b.getStudentName());
                pr.setPhone(b.getPhone());
                pr.setSeatNumber(b.getSeatNumber());
                pr.setShift(b.getShift());
                pr.setAmount(b.getFeeAmount() != null ? b.getFeeAmount() : 500);
                pr.setPaymentMode(b.getPaymentMode() != null ? b.getPaymentMode() : "CASH");
                pr.setPaymentType("NEW_BOOKING");
                pr.setReceiptNo("RCP-" + b.getId() + "01");
                pr.setPaidAt(LocalDateTime.now());
                pr.setRecordedBy("system");
                paymentRepo.save(pr);
            }
        }
    }
}
