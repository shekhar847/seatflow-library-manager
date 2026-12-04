package com.seatflow.library_backend;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/staff")
@CrossOrigin(origins = "*")
public class StaffController {

    private final StaffUserRepository staffRepo;
    private final PasswordConfig passwordConfig;

    public StaffController(StaffUserRepository staffRepo, PasswordConfig passwordConfig) {
        this.staffRepo = staffRepo;
        this.passwordConfig = passwordConfig;
    }

    private String role(HttpServletRequest req) {
        Object r = req.getAttribute("authRole");
        return r != null ? String.valueOf(r) : "OWNER";
    }

    @GetMapping
    public ResponseEntity<?> listStaff(HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can view the staff list!");
        }
        List<StaffUser> users = staffRepo.findAll();
        users.forEach(u -> u.setPassword("••••••"));
        return ResponseEntity.ok(users);
    }

    @PostMapping
    public ResponseEntity<?> createStaff(@RequestBody StaffUser newUser, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can add new staff!");
        }
        if (staffRepo.findByUsername(newUser.getUsername()).isPresent()) {
            return ResponseEntity.badRequest().body("This username already exists!");
        }
        if (newUser.getRole() == null || newUser.getRole().isBlank()) newUser.setRole("STAFF");
        if (newUser.getBranchId() == null) newUser.setBranchId(1L);
        newUser.setPassword(passwordConfig.encoder().encode(newUser.getPassword()));
        newUser.setActive(true);
        StaffUser saved = staffRepo.save(newUser);
        saved.setPassword("••••••");
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}/toggle")
    public ResponseEntity<?> toggleActive(@PathVariable Long id, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can update staff status!");
        }
        return staffRepo.findById(id).map(u -> {
            if ("admin".equalsIgnoreCase(u.getUsername())) {
                return ResponseEntity.badRequest().body("The primary admin account cannot be disabled!");
            }
            u.setActive(!u.isActive());
            StaffUser saved = staffRepo.save(u);
            saved.setPassword("••••••");
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteStaff(@PathVariable Long id, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can delete staff!");
        }
        return staffRepo.findById(id).map(u -> {
            if ("admin".equalsIgnoreCase(u.getUsername())) {
                return ResponseEntity.badRequest().body("The primary admin account cannot be deleted!");
            }
            staffRepo.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Staff removed"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
