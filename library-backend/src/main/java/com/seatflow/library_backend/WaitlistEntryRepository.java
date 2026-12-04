package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface WaitlistEntryRepository extends JpaRepository<WaitlistEntry, Long> {
    List<WaitlistEntry> findByBranchIdOrderByCreatedAtDesc(Long branchId);
}
