package com.seatflow.library_backend;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "seat_bookings")
public class SeatBooking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long branchId = 1L;
    private int seatNumber;
    private String shift;
    private String studentName;
    private String phone;
    private boolean feePaid;
    private LocalDate expiryDate;
    private Integer feeAmount;
    private Integer paidAmount = 0;

    private String paymentMode = "CASH"; // CASH, UPI, ONLINE
    private Integer discountAmount = 0;
    private Integer lockerFee = 0;
    private Integer registrationFee = 0;
    private Integer securityDeposit = 0;
    private String seatType = "STANDARD"; // STANDARD, AC, CABIN
    private String checkinToken;
    private LocalDate joinedDate;
    private String notes;

    private Boolean active = true;
    private LocalDate vacatedDate;

    public SeatBooking() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getBranchId() { return branchId; }
    public void setBranchId(Long branchId) { this.branchId = branchId; }

    public int getSeatNumber() { return seatNumber; }
    public void setSeatNumber(int seatNumber) { this.seatNumber = seatNumber; }

    public String getShift() { return shift; }
    public void setShift(String shift) { this.shift = shift; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public boolean isFeePaid() { return feePaid; }
    public void setFeePaid(boolean feePaid) { this.feePaid = feePaid; }

    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }

    public Integer getFeeAmount() { return feeAmount; }
    public void setFeeAmount(Integer feeAmount) { this.feeAmount = feeAmount; }

    public Integer getPaidAmount() { return paidAmount; }
    public void setPaidAmount(Integer paidAmount) { this.paidAmount = paidAmount; }

    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }

    public Integer getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(Integer discountAmount) { this.discountAmount = discountAmount; }

    public Integer getLockerFee() { return lockerFee; }
    public void setLockerFee(Integer lockerFee) { this.lockerFee = lockerFee; }

    public Integer getRegistrationFee() { return registrationFee; }
    public void setRegistrationFee(Integer registrationFee) { this.registrationFee = registrationFee; }

    public Integer getSecurityDeposit() { return securityDeposit; }
    public void setSecurityDeposit(Integer securityDeposit) { this.securityDeposit = securityDeposit; }

    public String getSeatType() { return seatType; }
    public void setSeatType(String seatType) { this.seatType = seatType; }

    public String getCheckinToken() { return checkinToken; }
    public void setCheckinToken(String checkinToken) { this.checkinToken = checkinToken; }

    public LocalDate getJoinedDate() { return joinedDate; }
    public void setJoinedDate(LocalDate joinedDate) { this.joinedDate = joinedDate; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }

    public boolean isActiveRecord() { return active == null || active; }

    public LocalDate getVacatedDate() { return vacatedDate; }
    public void setVacatedDate(LocalDate vacatedDate) { this.vacatedDate = vacatedDate; }
}
