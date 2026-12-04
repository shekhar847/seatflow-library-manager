package com.seatflow.library_backend;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/bookings")
@CrossOrigin(origins = "*")
public class SeatBookingController {

    private final SeatBookingRepository repo;
    private final ShiftConfigRepository shiftRepo;
    private final PaymentRecordRepository paymentRepo;
    private final AuditLogRepository auditRepo;

    public SeatBookingController(
            SeatBookingRepository repo,
            ShiftConfigRepository shiftRepo,
            PaymentRecordRepository paymentRepo,
            AuditLogRepository auditRepo
    ) {
        this.repo = repo;
        this.shiftRepo = shiftRepo;
        this.paymentRepo = paymentRepo;
        this.auditRepo = auditRepo;
    }

    private String actor(HttpServletRequest req) {
        Object u = req.getAttribute("authUser");
        return u != null ? String.valueOf(u) : "admin";
    }

    private String role(HttpServletRequest req) {
        Object r = req.getAttribute("authRole");
        return r != null ? String.valueOf(r) : "OWNER";
    }

    private boolean isFullDayShift(Long branchId, String shiftCode) {
        if ("FULL_DAY".equalsIgnoreCase(shiftCode)) return true;
        return shiftRepo.findByBranchIdOrderByIdAsc(branchId).stream()
                .anyMatch(s -> s.getCode().equalsIgnoreCase(shiftCode) && s.isFullDay());
    }

    private boolean hasShiftConflict(Long branchId, List<SeatBooking> existing, String targetShift, Long ignoreBookingId) {
        boolean targetIsFull = isFullDayShift(branchId, targetShift);
        for (SeatBooking b : existing) {
            if (!b.isActiveRecord()) continue;
            if (ignoreBookingId != null && ignoreBookingId.equals(b.getId())) continue;
            boolean sameShift = b.getShift().equalsIgnoreCase(targetShift);
            boolean existingIsFull = isFullDayShift(branchId, b.getShift());
            if (sameShift || targetIsFull || existingIsFull) {
                return true;
            }
        }
        return false;
    }

    private PaymentRecord createPaymentRecord(SeatBooking b, Integer amount, String mode, String type, String actorName) {
        PaymentRecord pr = new PaymentRecord();
        pr.setBranchId(b.getBranchId());
        pr.setBookingId(b.getId());
        pr.setStudentName(b.getStudentName());
        pr.setPhone(b.getPhone());
        pr.setSeatNumber(b.getSeatNumber());
        pr.setShift(b.getShift());
        pr.setAmount(amount);
        pr.setPaymentMode(mode != null && !mode.isBlank() ? mode : "CASH");
        pr.setPaymentType(type);
        pr.setReceiptNo("RCP-" + (System.currentTimeMillis() % 1000000));
        pr.setPaidAt(LocalDateTime.now());
        pr.setRecordedBy(actorName);
        return paymentRepo.save(pr);
    }

    private int calculateNetCollectible(SeatBooking b) {
        int base = b.getFeeAmount() != null ? b.getFeeAmount() : 0;
        int locker = b.getLockerFee() != null ? b.getLockerFee() : 0;
        int reg = b.getRegistrationFee() != null ? b.getRegistrationFee() : 0;
        int dep = b.getSecurityDeposit() != null ? b.getSecurityDeposit() : 0;
        int disc = b.getDiscountAmount() != null ? b.getDiscountAmount() : 0;
        return Math.max(0, base + locker + reg + dep - disc);
    }

    @GetMapping
    public List<SeatBooking> getAllBookings(@RequestParam(required = false) Long branchId) {
        if (branchId != null) {
            return repo.findByBranchIdAndActiveTrue(branchId);
        }
        return repo.findByActiveTrue();
    }

    @GetMapping("/archived")
    public List<SeatBooking> getArchivedBookings(@RequestParam(defaultValue = "1") Long branchId) {
        return repo.findByBranchIdAndActiveFalseOrderByVacatedDateDesc(branchId);
    }

    @PostMapping
    public ResponseEntity<?> bookSeat(@RequestBody SeatBooking newBooking, HttpServletRequest req) {
        Long branchId = newBooking.getBranchId() != null ? newBooking.getBranchId() : 1L;
        newBooking.setBranchId(branchId);
        newBooking.setActive(true);
        newBooking.setVacatedDate(null);

        List<SeatBooking> existing = repo.findByBranchIdAndSeatNumberAndActiveTrue(branchId, newBooking.getSeatNumber());
        if (hasShiftConflict(branchId, existing, newBooking.getShift(), null)) {
            return ResponseEntity.badRequest()
                    .body("Seat #" + newBooking.getSeatNumber() + " is already booked for this shift!");
        }

        if (newBooking.getExpiryDate() == null) newBooking.setExpiryDate(LocalDate.now().plusDays(30));
        if (newBooking.getJoinedDate() == null) newBooking.setJoinedDate(LocalDate.now());
        if (newBooking.getCheckinToken() == null || newBooking.getCheckinToken().isBlank()) {
            newBooking.setCheckinToken("SF-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        }
        if (newBooking.getSeatType() == null) newBooking.setSeatType("STANDARD");
        if (newBooking.getDiscountAmount() == null) newBooking.setDiscountAmount(0);
        if (newBooking.getLockerFee() == null) newBooking.setLockerFee(0);
        if (newBooking.getRegistrationFee() == null) newBooking.setRegistrationFee(0);
        if (newBooking.getSecurityDeposit() == null) newBooking.setSecurityDeposit(0);

        int net = calculateNetCollectible(newBooking);
        int initialPaid = newBooking.getPaidAmount() != null ? newBooking.getPaidAmount() : (newBooking.isFeePaid() ? net : 0);
        if (!newBooking.isFeePaid() && initialPaid <= 0) {
            newBooking.setPaidAmount(0);
            newBooking.setPaymentMode("PENDING");
        } else {
            newBooking.setPaidAmount(initialPaid);
            newBooking.setFeePaid(initialPaid >= net);
            if (newBooking.getPaymentMode() == null || newBooking.getPaymentMode().isBlank()) {
                newBooking.setPaymentMode("CASH");
            }
        }

        SeatBooking saved = repo.save(newBooking);

        if (saved.getPaidAmount() != null && saved.getPaidAmount() > 0) {
            String pType = saved.isFeePaid() ? "NEW_BOOKING" : "PARTIAL_PAYMENT";
            createPaymentRecord(saved, saved.getPaidAmount(), saved.getPaymentMode(), pType, actor(req));
        }

        auditRepo.save(new AuditLog(
                branchId,
                actor(req),
                role(req),
                "BOOK_SEAT",
                "Booked Seat #" + saved.getSeatNumber() + " (" + saved.getShift() + ") for " + saved.getStudentName()
        ));

        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateBooking(
            @PathVariable Long id,
            @RequestBody SeatBooking updates,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking b = opt.get();
        if (updates.getStudentName() != null && !updates.getStudentName().isBlank()) b.setStudentName(updates.getStudentName());
        if (updates.getPhone() != null && !updates.getPhone().isBlank()) b.setPhone(updates.getPhone());
        if (updates.getExpiryDate() != null) b.setExpiryDate(updates.getExpiryDate());
        if (updates.getFeeAmount() != null) b.setFeeAmount(updates.getFeeAmount());
        if (updates.getLockerFee() != null) b.setLockerFee(updates.getLockerFee());
        if (updates.getRegistrationFee() != null) b.setRegistrationFee(updates.getRegistrationFee());
        if (updates.getSecurityDeposit() != null) b.setSecurityDeposit(updates.getSecurityDeposit());
        if (updates.getDiscountAmount() != null) b.setDiscountAmount(updates.getDiscountAmount());
        if (updates.getNotes() != null) b.setNotes(updates.getNotes());

        int net = calculateNetCollectible(b);
        int paid = b.getPaidAmount() != null ? b.getPaidAmount() : 0;
        b.setFeePaid(paid >= net);

        SeatBooking saved = repo.save(b);
        auditRepo.save(new AuditLog(
                saved.getBranchId(),
                actor(req),
                role(req),
                "EDIT_BOOKING",
                "Edited Seat #" + saved.getSeatNumber() + " details for " + saved.getStudentName()
        ));
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{id}/pay")
    public ResponseEntity<?> recordPayment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking b = opt.get();
        int net = calculateNetCollectible(b);
        int currentPaid = b.getPaidAmount() != null ? b.getPaidAmount() : 0;
        int amount = body.get("amount") != null ? ((Number) body.get("amount")).intValue() : Math.max(0, net - currentPaid);
        String paymentMode = body.get("paymentMode") != null ? String.valueOf(body.get("paymentMode")) : "UPI";

        if (amount <= 0) {
            return ResponseEntity.badRequest().body("Payment amount must be greater than 0.");
        }

        int newPaid = currentPaid + amount;
        b.setPaidAmount(newPaid);
        b.setFeePaid(newPaid >= net);
        b.setPaymentMode(paymentMode);

        SeatBooking saved = repo.save(b);
        String type = saved.isFeePaid() ? "FEE_SETTLEMENT" : "PARTIAL_PAYMENT";
        PaymentRecord receipt = createPaymentRecord(saved, amount, paymentMode, type, actor(req));

        auditRepo.save(new AuditLog(
                saved.getBranchId(),
                actor(req),
                role(req),
                "RECORD_PAYMENT",
                "Collected ₹" + amount + " (" + paymentMode + ") for Seat #" + saved.getSeatNumber() + " (" + saved.getStudentName() + ")"
        ));

        return ResponseEntity.ok(Map.of("booking", saved, "receipt", receipt));
    }

    @PutMapping("/{id}/toggle-fee")
    public ResponseEntity<?> toggleFee(
            @PathVariable Long id,
            @RequestParam(defaultValue = "CASH") String paymentMode,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking booking = opt.get();
        boolean newStatus = !booking.isFeePaid();
        int net = calculateNetCollectible(booking);
        int prevPaid = booking.getPaidAmount() != null ? booking.getPaidAmount() : 0;

        booking.setFeePaid(newStatus);
        booking.setPaymentMode(newStatus ? paymentMode : "PENDING");
        booking.setPaidAmount(newStatus ? net : 0);
        SeatBooking saved = repo.save(booking);

        if (newStatus) {
            int delta = Math.max(0, net - prevPaid);
            if (delta > 0) {
                createPaymentRecord(saved, delta, paymentMode, "FEE_SETTLEMENT", actor(req));
            }
        }

        auditRepo.save(new AuditLog(
                saved.getBranchId(),
                actor(req),
                role(req),
                "TOGGLE_FEE",
                "Marked Seat #" + saved.getSeatNumber() + " (" + saved.getStudentName() + ") fee as " + (newStatus ? "PAID (" + paymentMode + ")" : "PENDING")
        ));

        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{id}/renew")
    public ResponseEntity<?> renewBooking(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking booking = opt.get();
        int days = body.get("days") != null ? ((Number) body.get("days")).intValue() : 30;
        int amount = body.get("amount") != null ? ((Number) body.get("amount")).intValue()
                : (booking.getFeeAmount() != null ? booking.getFeeAmount() : 500);
        String paymentMode = body.get("paymentMode") != null ? String.valueOf(body.get("paymentMode")) : "UPI";

        LocalDate baseDate = booking.getExpiryDate() != null && booking.getExpiryDate().isAfter(LocalDate.now())
                ? booking.getExpiryDate()
                : LocalDate.now();
        booking.setExpiryDate(baseDate.plusDays(days));
        booking.setFeePaid(true);
        booking.setPaidAmount(calculateNetCollectible(booking));
        booking.setPaymentMode(paymentMode);

        SeatBooking saved = repo.save(booking);
        PaymentRecord receipt = createPaymentRecord(saved, amount, paymentMode, "RENEWAL", actor(req));

        auditRepo.save(new AuditLog(
                saved.getBranchId(),
                actor(req),
                role(req),
                "RENEW_SEAT",
                "Renewed Seat #" + saved.getSeatNumber() + " (" + saved.getStudentName() + ") +" + days + "d, ₹" + amount + " via " + paymentMode
        ));

        return ResponseEntity.ok(Map.of("booking", saved, "receipt", receipt));
    }

    @PostMapping("/{id}/transfer")
    public ResponseEntity<?> transferSeat(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking booking = opt.get();
        int targetSeat = ((Number) body.get("targetSeatNumber")).intValue();
        Long branchId = booking.getBranchId() != null ? booking.getBranchId() : 1L;

        List<SeatBooking> targetExisting = repo.findByBranchIdAndSeatNumberAndActiveTrue(branchId, targetSeat);
        if (hasShiftConflict(branchId, targetExisting, booking.getShift(), booking.getId())) {
            return ResponseEntity.badRequest()
                    .body("Target Seat #" + targetSeat + " is already occupied for this shift!");
        }

        int oldSeat = booking.getSeatNumber();
        booking.setSeatNumber(targetSeat);
        SeatBooking saved = repo.save(booking);

        auditRepo.save(new AuditLog(
                branchId,
                actor(req),
                role(req),
                "TRANSFER_SEAT",
                "Transferred " + saved.getStudentName() + " from Seat #" + oldSeat + " to Seat #" + targetSeat
        ));

        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{id}/readmit")
    public ResponseEntity<?> readmitArchived(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req
    ) {
        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking old = opt.get();
        int seatNumber = body.get("seatNumber") != null ? ((Number) body.get("seatNumber")).intValue() : old.getSeatNumber();
        String shift = body.get("shift") != null ? String.valueOf(body.get("shift")) : old.getShift();
        String paymentMode = body.get("paymentMode") != null ? String.valueOf(body.get("paymentMode")) : "UPI";
        Long branchId = old.getBranchId() != null ? old.getBranchId() : 1L;

        List<SeatBooking> existing = repo.findByBranchIdAndSeatNumberAndActiveTrue(branchId, seatNumber);
        if (hasShiftConflict(branchId, existing, shift, null)) {
            return ResponseEntity.badRequest().body("Seat #" + seatNumber + " is already booked for " + shift + "!");
        }

        old.setSeatNumber(seatNumber);
        old.setShift(shift);
        old.setActive(true);
        old.setVacatedDate(null);
        old.setExpiryDate(LocalDate.now().plusDays(30));
        old.setFeePaid(true);
        old.setPaidAmount(calculateNetCollectible(old));
        old.setPaymentMode(paymentMode);

        SeatBooking saved = repo.save(old);
        PaymentRecord receipt = createPaymentRecord(saved, calculateNetCollectible(saved), paymentMode, "RE_ADMISSION", actor(req));

        auditRepo.save(new AuditLog(
                branchId,
                actor(req),
                role(req),
                "READMIT_STUDENT",
                "Re-admitted " + saved.getStudentName() + " to Seat #" + saved.getSeatNumber() + " (" + saved.getShift() + ")"
        ));

        return ResponseEntity.ok(Map.of("booking", saved, "receipt", receipt));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> vacateSeat(@PathVariable Long id, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only the Owner can vacate/delete seats! Staff does not have delete permission.");
        }

        Optional<SeatBooking> opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        SeatBooking b = opt.get();
        b.setActive(false);
        b.setVacatedDate(LocalDate.now());
        repo.save(b);

        auditRepo.save(new AuditLog(
                b.getBranchId(),
                actor(req),
                role(req),
                "VACATE_SEAT",
                "Vacated Seat #" + b.getSeatNumber() + " (" + b.getStudentName() + ") — moved to Ex-Students Archive"
        ));

        return ResponseEntity.ok(Map.of("message", "Seat vacated and archived"));
    }
}
