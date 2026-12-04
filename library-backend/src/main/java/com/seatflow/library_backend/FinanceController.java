package com.seatflow.library_backend;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/finance")
@CrossOrigin(origins = "*")
public class FinanceController {

    private final PaymentRecordRepository paymentRepo;
    private final ExpenseRepository expenseRepo;
    private final AuditLogRepository auditRepo;

    public FinanceController(
            PaymentRecordRepository paymentRepo,
            ExpenseRepository expenseRepo,
            AuditLogRepository auditRepo
    ) {
        this.paymentRepo = paymentRepo;
        this.expenseRepo = expenseRepo;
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

    @GetMapping("/payments")
    public List<PaymentRecord> getPayments(@RequestParam(defaultValue = "1") Long branchId) {
        return paymentRepo.findByBranchIdOrderByPaidAtDesc(branchId);
    }

    @GetMapping("/expenses")
    public List<Expense> getExpenses(@RequestParam(defaultValue = "1") Long branchId) {
        return expenseRepo.findByBranchIdOrderByExpenseDateDescIdDesc(branchId);
    }

    @PostMapping("/expenses")
    public Expense addExpense(@RequestBody Expense expense, HttpServletRequest req) {
        if (expense.getBranchId() == null) expense.setBranchId(1L);
        if (expense.getExpenseDate() == null) expense.setExpenseDate(LocalDate.now());
        if (expense.getPaymentMode() == null) expense.setPaymentMode("CASH");
        String user = actor(req);
        expense.setRecordedBy(user);
        Expense saved = expenseRepo.save(expense);
        auditRepo.save(new AuditLog(
                saved.getBranchId(),
                user,
                role(req),
                "ADD_EXPENSE",
                "Added expense: " + saved.getTitle() + " (₹" + saved.getAmount() + ")"
        ));
        return saved;
    }

    @DeleteMapping("/expenses/{id}")
    public ResponseEntity<?> deleteExpense(@PathVariable Long id, HttpServletRequest req) {
        if ("STAFF".equalsIgnoreCase(role(req))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Only the Owner can delete expenses!");
        }
        return expenseRepo.findById(id).map(exp -> {
            expenseRepo.deleteById(id);
            auditRepo.save(new AuditLog(exp.getBranchId(), actor(req), role(req), "DELETE_EXPENSE", "Deleted expense: " + exp.getTitle()));
            return ResponseEntity.ok(Map.of("message", "Expense deleted"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
