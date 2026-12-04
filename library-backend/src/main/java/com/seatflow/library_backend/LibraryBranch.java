package com.seatflow.library_backend;

import jakarta.persistence.*;

@Entity
@Table(name = "library_branches")
public class LibraryBranch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String address;
    private int totalSeats = 30;
    private String upiId;
    private String wifiSsid;
    private String wifiPassword;

    @Column(length = 1000)
    private String noticeMessage;

    @Column(length = 2000)
    private String seatCategoriesJson; // e.g. {"1":"CABIN","2":"AC"}

    public LibraryBranch() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public int getTotalSeats() { return totalSeats; }
    public void setTotalSeats(int totalSeats) { this.totalSeats = totalSeats; }

    public String getUpiId() { return upiId; }
    public void setUpiId(String upiId) { this.upiId = upiId; }

    public String getWifiSsid() { return wifiSsid; }
    public void setWifiSsid(String wifiSsid) { this.wifiSsid = wifiSsid; }

    public String getWifiPassword() { return wifiPassword; }
    public void setWifiPassword(String wifiPassword) { this.wifiPassword = wifiPassword; }

    public String getNoticeMessage() { return noticeMessage; }
    public void setNoticeMessage(String noticeMessage) { this.noticeMessage = noticeMessage; }

    public String getSeatCategoriesJson() { return seatCategoriesJson; }
    public void setSeatCategoriesJson(String seatCategoriesJson) { this.seatCategoriesJson = seatCategoriesJson; }
}
