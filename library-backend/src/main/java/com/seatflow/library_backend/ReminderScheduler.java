package com.seatflow.library_backend;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.List;

@Service
public class ReminderScheduler {

    private final SeatBookingRepository bookingRepo;
    private final AuditLogRepository auditRepo;
    private final String webhookUrl;

    public ReminderScheduler(
            SeatBookingRepository bookingRepo,
            AuditLogRepository auditRepo,
            @Value("${seatflow.whatsapp.webhook-url:}") String webhookUrl
    ) {
        this.bookingRepo = bookingRepo;
        this.auditRepo = auditRepo;
        this.webhookUrl = webhookUrl;
    }

    @Scheduled(cron = "0 0 9 * * *")
    public int runDailyReminderCheck() {
        LocalDate today = LocalDate.now();
        LocalDate threshold = today.plusDays(3);
        List<SeatBooking> activeBookings = bookingRepo.findByActiveTrue();

        int count = 0;
        for (SeatBooking b : activeBookings) {
            boolean expiring = b.getExpiryDate() != null && !b.getExpiryDate().isAfter(threshold);
            boolean due = !b.isFeePaid();
            if (expiring || due) {
                count++;
                dispatchWebhookIfConfigured(b, due, expiring);
                auditRepo.save(new AuditLog(
                        b.getBranchId(),
                        "scheduler",
                        "SYSTEM",
                        "AUTO_REMINDER",
                        "Auto reminder queued for " + b.getStudentName() + " (Seat #" + b.getSeatNumber() + ", Phone: " + b.getPhone() + ")"
                ));
            }
        }
        return count;
    }

    private void dispatchWebhookIfConfigured(SeatBooking b, boolean due, boolean expiring) {
        if (webhookUrl == null || webhookUrl.isBlank()) return;
        try {
            String payload = String.format(
                    "{\"studentName\":\"%s\",\"phone\":\"%s\",\"seatNumber\":%d,\"feeDue\":%b,\"expiring\":%b,\"expiryDate\":\"%s\"}",
                    b.getStudentName(), b.getPhone(), b.getSeatNumber(), due, expiring, b.getExpiryDate()
            );
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(webhookUrl))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpClient.newHttpClient().send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception ignored) {
            // Webhook failure should not interrupt scheduler
        }
    }
}
