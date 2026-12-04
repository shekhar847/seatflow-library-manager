package com.seatflow.library_backend;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class LibraryBackendApplicationTests {

    @Autowired
    private WebApplicationContext wac;

    @Autowired
    private JwtAuthFilter jwtAuthFilter;

    @Autowired
    private JwtTokenUtil jwtTokenUtil;

    @Autowired
    private SeatBookingRepository bookingRepo;

    private MockMvc mockMvc() {
        return MockMvcBuilders.webAppContextSetup(wac).addFilters(jwtAuthFilter).build();
    }

    @Test
    void unauthenticatedApiRequestIsRejectedWith401() throws Exception {
        mockMvc().perform(get("/api/bookings"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ownerAndStaffCanLoginWithBcryptAndReceiveJwt() throws Exception {
        MvcResult ownerRes = mockMvc().perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"admin123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        assertTrue(ownerRes.getResponse().getContentAsString().contains("\"role\":\"OWNER\""));

        MvcResult staffRes = mockMvc().perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"staff\",\"password\":\"staff123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        assertTrue(staffRes.getResponse().getContentAsString().contains("\"role\":\"STAFF\""));
    }

    @Test
    void bookingConflictPartialPaymentEditArchiveAndRoleGuardWork() throws Exception {
        MockMvc mvc = mockMvc();
        String ownerJwt = "Bearer " + jwtTokenUtil.generateToken("admin", "OWNER", 1L);
        String staffJwt = "Bearer " + jwtTokenUtil.generateToken("staff", "STAFF", 1L);

        int testSeat = 30;
        // Clean up any existing test booking on seat 30 if unused, or pick unique high seat 999
        testSeat = 999;

        String createJson = String.format(
                "{\"branchId\":1,\"seatNumber\":%d,\"shift\":\"MORNING\",\"studentName\":\"Test Student\",\"phone\":\"9999999999\",\"feeAmount\":500,\"paidAmount\":200,\"feePaid\":false,\"paymentMode\":\"UPI\",\"expiryDate\":\"%s\"}",
                testSeat, LocalDate.now().plusDays(5)
        );

        MvcResult created = mvc.perform(post("/api/bookings")
                        .header("Authorization", ownerJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson))
                .andExpect(status().isOk())
                .andReturn();

        String body = created.getResponse().getContentAsString();
        assertTrue(body.contains("\"feePaid\":false"));
        assertTrue(body.contains("\"paidAmount\":200"));

        // Extract booking ID
        SeatBooking saved = bookingRepo.findByBranchIdAndSeatNumberAndActiveTrue(1L, testSeat).get(0);
        Long id = saved.getId();

        try {
            // Shift conflict check: FULL_DAY on same seat must fail with 400
            String conflictJson = String.format(
                    "{\"branchId\":1,\"seatNumber\":%d,\"shift\":\"FULL_DAY\",\"studentName\":\"Conflict\",\"phone\":\"8888888888\",\"feeAmount\":900,\"feePaid\":true}",
                    testSeat
            );
            mvc.perform(post("/api/bookings")
                            .header("Authorization", ownerJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(conflictJson))
                    .andExpect(status().isBadRequest());

            // Partial payment completes remaining ₹300 -> feePaid becomes true
            mvc.perform(post("/api/bookings/" + id + "/pay")
                            .header("Authorization", staffJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"amount\":300,\"paymentMode\":\"CASH\"}"))
                    .andExpect(status().isOk());

            SeatBooking afterPay = bookingRepo.findById(id).orElseThrow();
            assertTrue(afterPay.isFeePaid());
            assertEquals(500, afterPay.getPaidAmount());

            // Edit booking name
            mvc.perform(put("/api/bookings/" + id)
                            .header("Authorization", ownerJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"studentName\":\"Updated Student\"}"))
                    .andExpect(status().isOk());
            assertEquals("Updated Student", bookingRepo.findById(id).orElseThrow().getStudentName());

            // STAFF cannot vacate (403)
            mvc.perform(delete("/api/bookings/" + id)
                            .header("Authorization", staffJwt))
                    .andExpect(status().isForbidden());

            // OWNER vacates -> soft-deleted into archive
            mvc.perform(delete("/api/bookings/" + id)
                            .header("Authorization", ownerJwt))
                    .andExpect(status().isOk());
            assertFalse(bookingRepo.findById(id).orElseThrow().isActiveRecord());
        } finally {
            bookingRepo.deleteById(id);
        }
    }
}
