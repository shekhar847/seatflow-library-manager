package com.seatflow.library_backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SeatBookingRepository extends JpaRepository<SeatBooking, Long> {
    List<SeatBooking> findByBranchIdAndActiveTrue(Long branchId);
    List<SeatBooking> findByBranchIdAndActiveFalseOrderByVacatedDateDesc(Long branchId);
    List<SeatBooking> findByBranchIdAndSeatNumberAndActiveTrue(Long branchId, int seatNumber);
    List<SeatBooking> findByActiveTrue();
    Optional<SeatBooking> findByCheckinToken(String checkinToken);
}
