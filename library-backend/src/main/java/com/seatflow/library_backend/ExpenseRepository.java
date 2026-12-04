package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByBranchIdOrderByExpenseDateDescIdDesc(Long branchId);
}
