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

@RestController
@RequestMapping("/api/operations")
@CrossOrigin(origins = "*")
public class OperationsController {

    private final WaitlistEntryRepository waitlistRepo;
    private final AttendanceRecordRepository attendanceRepo;
    private final SeatBookingRepository bookingRepo;
    private final PaymentRecordRepository paymentRepo;
    private final ExpenseRepository expenseRepo;
    private final AuditLogRepository auditRepo;
    private final ReminderScheduler reminderScheduler;

    public OperationsController(
            WaitlistEntryRepository waitlistRepo,
            AttendanceRecordRepository attendanceRepo,
            SeatBookingRepository bookingRepo,
            PaymentRecordRepository paymentRepo,
            ExpenseRepository expenseRepo,
            AuditLogRepository auditRepo,
            ReminderScheduler reminderScheduler
    ) {
        this.waitlistRepo = waitlistRepo;
        this.attendanceRepo = attendanceRepo;
        this.bookingRepo = bookingRepo;
        this.paymentRepo = paymentRepo;
        this.expenseRepo = expenseRepo;
        this.auditRepo = auditRepo;
        this.reminderScheduler = reminderScheduler;
    }

    private String actor(HttpServletRequest req) {
        Object u = req.getAttribute("authUser");
        return u != null ? String.valueOf(u) : "admin";
    }

    private String role(HttpServletRequest req) {
        Object r = req.getAttribute("authRole");
        return r != null ? String.valueOf(r) : "OWNER";
    }

    @GetMapping("/waitlist")
    public List<WaitlistEntry> getWaitlist(@RequestParam(defaultValue = "1") Long branchId) {
        return waitlistRepo.findByBranchIdOrderByCreatedAtDesc(branchId);
    }

    @PostMapping("/waitlist")
    public WaitlistEntry addWaitlist(@RequestBody WaitlistEntry entry, HttpServletRequest req) {
        if (entry.getBranchId() == null) entry.setBranchId(1L);
        if (entry.getStatus() == null) entry.setStatus("WAITING");
        if (entry.getSource() == null) entry.setSource("STAFF_WAITLIST");
        entry.setCreatedAt(LocalDateTime.now());
        WaitlistEntry saved = waitlistRepo.save(entry);
        auditRepo.save(new AuditLog(saved.getBranchId(), actor(req), role(req), "ADD_WAITLIST", "Added " + saved.getStudentName() + " to waitlist"));
        return saved;
    }

    @PutMapping("/waitlist/{id}/status")
    public ResponseEntity<?> updateWaitlistStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return waitlistRepo.findById(id).map(w -> {
            w.setStatus(body.getOrDefault("status", "CONVERTED"));
            return ResponseEntity.ok(waitlistRepo.save(w));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/waitlist/{id}")
    public void deleteWaitlist(@PathVariable Long id) {
        waitlistRepo.deleteById(id);
    }

    @GetMapping("/attendance/today")
    public List<AttendanceRecord> getTodayAttendance(@RequestParam(defaultValue = "1") Long branchId) {
        return attendanceRepo.findByBranchIdAndAttendanceDateOrderByCheckinTimeDesc(branchId, LocalDate.now());
    }

    @PostMapping("/attendance/checkin")
    public ResponseEntity<?> checkInOrOut(@RequestBody Map<String, Object> body, HttpServletRequest req) {
        Long branchId = body.get("branchId") != null ? ((Number) body.get("branchId")).longValue() : 1L;
        String query = String.valueOf(body.getOrDefault("query", "")).trim();
        if (query.isEmpty()) {
            return ResponseEntity.badRequest().body("Please enter a QR token, phone number, or seat #.");
        }

        List<SeatBooking> branchBookings = bookingRepo.findByBranchIdAndActiveTrue(branchId);
        Optional<SeatBooking> matchOpt = branchBookings.stream()
                .filter(b -> (b.getCheckinToken() != null && b.getCheckinToken().equalsIgnoreCase(query))
                        || (b.getPhone() != null && b.getPhone().equals(query))
                        || String.valueOf(b.getSeatNumber()).equals(query))
                .findFirst();

        if (matchOpt.isEmpty()) {
            return ResponseEntity.badRequest().body("No active seat booking found for: " + query);
        }

        SeatBooking booking = matchOpt.get();
        LocalDate today = LocalDate.now();
        List<AttendanceRecord> todayRecords = attendanceRepo.findByBranchIdAndAttendanceDateOrderByCheckinTimeDesc(branchId, today);

        Optional<AttendanceRecord> openSession = todayRecords.stream()
                .filter(r -> r.getBookingId().equals(booking.getId()) && r.getCheckoutTime() == null)
                .findFirst();

        if (openSession.isPresent()) {
            AttendanceRecord rec = openSession.get();
            rec.setCheckoutTime(LocalDateTime.now());
            attendanceRepo.save(rec);
            return ResponseEntity.ok(Map.of("mode", "CHECKOUT", "record", rec, "booking", booking));
        }

        boolean expired = booking.getExpiryDate() != null && booking.getExpiryDate().isBefore(today);
        boolean feeAlert = !booking.isFeePaid() || expired;

        AttendanceRecord rec = new AttendanceRecord();
        rec.setBranchId(branchId);
        rec.setBookingId(booking.getId());
        rec.setStudentName(booking.getStudentName());
        rec.setSeatNumber(booking.getSeatNumber());
        rec.setShift(booking.getShift());
        rec.setAttendanceDate(today);
        rec.setCheckinTime(LocalDateTime.now());
        rec.setFeeAlert(feeAlert);
        AttendanceRecord saved = attendanceRepo.save(rec);

        auditRepo.save(new AuditLog(
                branchId,
                actor(req),
                role(req),
                "CHECK_IN",
                booking.getStudentName() + " (Seat #" + booking.getSeatNumber() + ") checked in" + (feeAlert ? " [FEE/EXPIRY ALERT]" : "")
        ));

        return ResponseEntity.ok(Map.of(
                "mode", "CHECKIN",
                "record", saved,
                "booking", booking,
                "feeAlert", feeAlert,
                "expired", expired
        ));
    }

    @PostMapping("/reminders/run")
    public Map<String, Object> runAutoRemindersNow() {
        int processed = reminderScheduler.runDailyReminderCheck();
        return Map.of("queuedCount", processed);
    }

    @PostMapping("/reset-data")
    public ResponseEntity<?> resetAllTransactionalData(HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can reset data!");
        }
        attendanceRepo.deleteAll();
        paymentRepo.deleteAll();
        expenseRepo.deleteAll();
        waitlistRepo.deleteAll();
        bookingRepo.deleteAll();
        auditRepo.deleteAll();
        return ResponseEntity.ok(Map.of("message", "All bookings, payments, expenses, waitlist, attendance, and audit logs cleared."));
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> getAuditLogs(@RequestParam(defaultValue = "1") Long branchId) {
        return auditRepo.findByBranchIdOrderByTimestampDesc(branchId);
    }
}
