package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {
    List<AttendanceRecord> findByBranchIdAndAttendanceDateOrderByCheckinTimeDesc(Long branchId, LocalDate attendanceDate);
}
