package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PaymentRecordRepository extends JpaRepository<PaymentRecord, Long> {
    List<PaymentRecord> findByBranchIdOrderByPaidAtDesc(Long branchId);
    List<PaymentRecord> findByBookingIdOrderByPaidAtDesc(Long bookingId);
}
