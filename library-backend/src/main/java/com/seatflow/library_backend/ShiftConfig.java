package com.seatflow.library_backend;

import jakarta.persistence.*;

@Entity
@Table(name = "shift_configs")
public class ShiftConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long branchId = 1L;
    private String code;       // e.g. MORNING, EVENING, NIGHT, FULL_DAY
    private String label;      // e.g. Morning, Evening, Night, Full Day
    private String timing;     // e.g. 6 AM - 2 PM
    private Integer fee = 500;
    private boolean fullDay = false;

    public ShiftConfig() {}

    public ShiftConfig(Long branchId, String code, String label, String timing, Integer fee, boolean fullDay) {
        this.branchId = branchId;
        this.code = code;
        this.label = label;
        this.timing = timing;
        this.fee = fee;
        this.fullDay = fullDay;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getBranchId() { return branchId; }
    public void setBranchId(Long branchId) { this.branchId = branchId; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }

    public String getTiming() { return timing; }
    public void setTiming(String timing) { this.timing = timing; }

    public Integer getFee() { return fee; }
    public void setFee(Integer fee) { this.fee = fee; }

    public boolean isFullDay() { return fullDay; }
    public void setFullDay(boolean fullDay) { this.fullDay = fullDay; }
}
