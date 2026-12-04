package com.seatflow.library_backend;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/public")
@CrossOrigin(origins = "*")
public class PublicPortalController {

    private final SeatBookingRepository bookingRepo;
    private final LibraryBranchRepository branchRepo;
    private final ShiftConfigRepository shiftRepo;
    private final PaymentRecordRepository paymentRepo;
    private final WaitlistEntryRepository waitlistRepo;

    public PublicPortalController(
            SeatBookingRepository bookingRepo,
            LibraryBranchRepository branchRepo,
            ShiftConfigRepository shiftRepo,
            PaymentRecordRepository paymentRepo,
            WaitlistEntryRepository waitlistRepo
    ) {
        this.bookingRepo = bookingRepo;
        this.branchRepo = branchRepo;
        this.shiftRepo = shiftRepo;
        this.paymentRepo = paymentRepo;
        this.waitlistRepo = waitlistRepo;
    }

    @GetMapping("/portal/{token}")
    public ResponseEntity<?> getStudentPortal(@PathVariable String token) {
        Optional<SeatBooking> opt = bookingRepo.findByCheckinToken(token.trim());
        if (opt.isEmpty() || !opt.get().isActiveRecord()) {
            return ResponseEntity.notFound().build();
        }
        SeatBooking booking = opt.get();
        LibraryBranch branch = branchRepo.findById(booking.getBranchId() != null ? booking.getBranchId() : 1L)
                .orElse(null);
        List<PaymentRecord> receipts = paymentRepo.findByBookingIdOrderByPaidAtDesc(booking.getId());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("booking", booking);
        resp.put("branch", branch);
        resp.put("receipts", receipts);
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/library/{branchId}")
    public ResponseEntity<?> getPublicLibraryOverview(@PathVariable Long branchId) {
        Optional<LibraryBranch> branchOpt = branchRepo.findById(branchId);
        if (branchOpt.isEmpty()) return ResponseEntity.notFound().build();

        LibraryBranch branch = branchOpt.get();
        List<ShiftConfig> shifts = shiftRepo.findByBranchIdOrderByIdAsc(branchId);
        List<SeatBooking> bookings = bookingRepo.findByBranchIdAndActiveTrue(branchId);

        List<Map<String, Object>> shiftAvailability = new ArrayList<>();
        for (ShiftConfig shift : shifts) {
            long occupied = 0;
            for (int seat = 1; seat <= branch.getTotalSeats(); seat++) {
                final int s = seat;
                boolean taken = bookings.stream().anyMatch(b ->
                        b.getSeatNumber() == s &&
                        (b.getShift().equalsIgnoreCase(shift.getCode())
                                || b.getShift().equalsIgnoreCase("FULL_DAY")
                                || shift.isFullDay())
                );
                if (taken) occupied++;
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("code", shift.getCode());
            item.put("label", shift.getLabel());
            item.put("timing", shift.getTiming());
            item.put("fee", shift.getFee());
            item.put("availableSeats", Math.max(0, branch.getTotalSeats() - occupied));
            item.put("totalSeats", branch.getTotalSeats());
            shiftAvailability.add(item);
        }

        return ResponseEntity.ok(Map.of(
                "branchName", branch.getName(),
                "address", branch.getAddress() != null ? branch.getAddress() : "",
                "totalSeats", branch.getTotalSeats(),
                "noticeMessage", branch.getNoticeMessage() != null ? branch.getNoticeMessage() : "",
                "shifts", shiftAvailability
        ));
    }

    @PostMapping("/inquiry")
    public WaitlistEntry submitPublicInquiry(@RequestBody WaitlistEntry entry) {
        if (entry.getBranchId() == null) entry.setBranchId(1L);
        entry.setSource("PUBLIC_INQUIRY");
        entry.setStatus("WAITING");
        entry.setCreatedAt(LocalDateTime.now());
        return waitlistRepo.save(entry);
    }
}
