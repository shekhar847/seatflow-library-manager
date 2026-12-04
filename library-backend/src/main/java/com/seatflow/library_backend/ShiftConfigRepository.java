package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ShiftConfigRepository extends JpaRepository<ShiftConfig, Long> {
    List<ShiftConfig> findByBranchIdOrderByIdAsc(Long branchId);
}
