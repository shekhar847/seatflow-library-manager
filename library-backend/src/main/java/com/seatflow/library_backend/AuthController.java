package com.seatflow.library_backend;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final StaffUserRepository staffRepo;
    private final PasswordConfig passwordConfig;
    private final JwtTokenUtil jwtTokenUtil;

    public AuthController(
            StaffUserRepository staffRepo,
            PasswordConfig passwordConfig,
            JwtTokenUtil jwtTokenUtil
    ) {
        this.staffRepo = staffRepo;
        this.passwordConfig = passwordConfig;
        this.jwtTokenUtil = jwtTokenUtil;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String username = credentials.get("username");
        String password = credentials.get("password");

        if (username == null || password == null) {
            return ResponseEntity.status(401).body("Username and password are required!");
        }

        Optional<StaffUser> userOpt = staffRepo.findByUsername(username.trim());
        if (userOpt.isPresent()) {
            StaffUser user = userOpt.get();
            if (!user.isActive()) {
                return ResponseEntity.status(403).body("Account is disabled. Please contact the Owner.");
            }
            if (passwordConfig.encoder().matches(password, user.getPassword())) {
                Long bId = user.getBranchId() != null ? user.getBranchId() : 1L;
                String token = jwtTokenUtil.generateToken(user.getUsername(), user.getRole(), bId);
                return ResponseEntity.ok(Map.of(
                        "message", "Login successful",
                        "token", token,
                        "username", user.getUsername(),
                        "fullName", user.getFullName() != null ? user.getFullName() : user.getUsername(),
                        "role", user.getRole(),
                        "branchId", bId
                ));
            }
        }

        return ResponseEntity.status(401).body("Invalid username or password!");
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        String username = (String) request.getAttribute("authUser");
        if (username == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }
        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");
        if (newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body("New password must be at least 6 characters.");
        }

        Optional<StaffUser> userOpt = staffRepo.findByUsername(username);
        if (userOpt.isEmpty()) return ResponseEntity.notFound().build();

        StaffUser user = userOpt.get();
        if (!passwordConfig.encoder().matches(currentPassword, user.getPassword())) {
            return ResponseEntity.badRequest().body("Current password is incorrect!");
        }
        user.setPassword(passwordConfig.encoder().encode(newPassword));
        staffRepo.save(user);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully!"));
    }
}
