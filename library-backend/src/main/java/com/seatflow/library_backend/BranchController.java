package com.seatflow.library_backend;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/branches")
@CrossOrigin(origins = "*")
public class BranchController {

    private final LibraryBranchRepository branchRepo;
    private final ShiftConfigRepository shiftRepo;
    private final AuditLogRepository auditRepo;

    public BranchController(
            LibraryBranchRepository branchRepo,
            ShiftConfigRepository shiftRepo,
            AuditLogRepository auditRepo
    ) {
        this.branchRepo = branchRepo;
        this.shiftRepo = shiftRepo;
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

    @GetMapping
    public List<LibraryBranch> getAllBranches() {
        return branchRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<?> createBranch(@RequestBody LibraryBranch branch, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can create a new branch!");
        }
        if (branch.getTotalSeats() <= 0) branch.setTotalSeats(30);
        if (branch.getSeatCategoriesJson() == null) branch.setSeatCategoriesJson("{}");
        LibraryBranch saved = branchRepo.save(branch);

        shiftRepo.save(new ShiftConfig(saved.getId(), "MORNING", "Morning", "6 AM – 2 PM", 500, false));
        shiftRepo.save(new ShiftConfig(saved.getId(), "EVENING", "Evening", "2 PM – 10 PM", 500, false));
        shiftRepo.save(new ShiftConfig(saved.getId(), "FULL_DAY", "Full Day", "6 AM – 10 PM", 900, true));

        auditRepo.save(new AuditLog(saved.getId(), actor(req), role(req), "CREATE_BRANCH", "Created branch: " + saved.getName()));
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateBranch(
            @PathVariable Long id,
            @RequestBody LibraryBranch updates,
            HttpServletRequest req
    ) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can update branch settings!");
        }
        return branchRepo.findById(id).map(b -> {
            if (updates.getName() != null) b.setName(updates.getName());
            if (updates.getAddress() != null) b.setAddress(updates.getAddress());
            if (updates.getTotalSeats() > 0) b.setTotalSeats(updates.getTotalSeats());
            if (updates.getUpiId() != null) b.setUpiId(updates.getUpiId());
            if (updates.getWifiSsid() != null) b.setWifiSsid(updates.getWifiSsid());
            if (updates.getWifiPassword() != null) b.setWifiPassword(updates.getWifiPassword());
            if (updates.getNoticeMessage() != null) b.setNoticeMessage(updates.getNoticeMessage());
            if (updates.getSeatCategoriesJson() != null) b.setSeatCategoriesJson(updates.getSeatCategoriesJson());
            LibraryBranch saved = branchRepo.save(b);
            auditRepo.save(new AuditLog(id, actor(req), role(req), "UPDATE_BRANCH", "Updated settings for " + saved.getName()));
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{branchId}/shifts")
    public List<ShiftConfig> getShifts(@PathVariable Long branchId) {
        return shiftRepo.findByBranchIdOrderByIdAsc(branchId);
    }

    @PostMapping("/{branchId}/shifts")
    public ResponseEntity<?> addOrUpdateShift(
            @PathVariable Long branchId,
            @RequestBody ShiftConfig shift,
            HttpServletRequest req
    ) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can modify shifts!");
        }
        shift.setBranchId(branchId);
        if (shift.getCode() == null || shift.getCode().isBlank()) {
            shift.setCode(shift.getLabel().trim().toUpperCase().replaceAll("\\s+", "_"));
        }
        ShiftConfig saved = shiftRepo.save(shift);
        auditRepo.save(new AuditLog(branchId, actor(req), role(req), "SAVE_SHIFT", "Saved shift " + saved.getLabel() + " (₹" + saved.getFee() + ")"));
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{branchId}/shifts/{shiftId}")
    public ResponseEntity<?> deleteShift(
            @PathVariable Long branchId,
            @PathVariable Long shiftId,
            HttpServletRequest req
    ) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can delete shifts!");
        }
        shiftRepo.deleteById(shiftId);
        return ResponseEntity.ok(Map.of("message", "Shift deleted"));
    }
}
