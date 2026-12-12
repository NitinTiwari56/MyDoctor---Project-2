package com.mydoctor.security;

import com.mydoctor.exception.TooManyRequestsException;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Slf4j
public class LoginRateLimiterService {

    private final Map<String, BucketHolder> buckets = new ConcurrentHashMap<>();

    @Value("${app.rate-limit.login.max-requests:5}")
    private int maxRequests;

    @Value("${app.rate-limit.login.window-minutes:10}")
    private int windowMinutes;

    /**
     * Consumes 1 login token for the caller's IP address, or throws HTTP 429
     * when the 5-requests-per-10-minutes quota is exhausted.
     *
     * @return remaining login requests left in the active 10-minute window
     */
    public long consumeOrThrow(HttpServletRequest request) {
        String clientKey = extractClientIp(request);
        long now = System.currentTimeMillis();

        BucketHolder holder = buckets.compute(clientKey, (key, existing) -> {
            if (existing == null) {
                return new BucketHolder(createNewBucket(), now);
            }
            existing.lastSeenMs = now;
            return existing;
        });

        ConsumptionProbe probe = holder.bucket.tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) {
            return probe.getRemainingTokens();
        }

        long waitSeconds = Math.max(1L, (probe.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L);
        String formattedWait = formatWaitDuration(waitSeconds);
        String message = String.format(
                "Too many login requests (limit: %d per %d minutes). Please try again in %s.",
                maxRequests, windowMinutes, formattedWait
        );
        throw new TooManyRequestsException(message, waitSeconds);
    }

    private Bucket createNewBucket() {
        Bandwidth limit = Bandwidth.builder()
                .capacity(maxRequests)
                .refillIntervally(maxRequests, Duration.ofMinutes(windowMinutes))
                .build();

        return Bucket.builder()
                .addLimit(limit)
                .build();
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String remoteAddr = request.getRemoteAddr();
        return (remoteAddr != null && !remoteAddr.isBlank()) ? remoteAddr : "unknown";
    }

    private String formatWaitDuration(long totalSeconds) {
        long mins = totalSeconds / 60;
        long secs = totalSeconds % 60;
        if (mins > 0 && secs > 0) {
            return mins + "m " + secs + "s";
        }
        if (mins > 0) {
            return mins + "m";
        }
        return secs + "s";
    }

    /**
     * Periodically evicts idle IP buckets that haven't sent any login requests
     * in twice the rate-limit window so memory never grows unbounded.
     */
    @Scheduled(fixedDelay = 600_000, initialDelay = 600_000)
    public void evictIdleBuckets() {
        long expiryCutoff = System.currentTimeMillis() - Duration.ofMinutes(windowMinutes * 2L).toMillis();
        buckets.entrySet().removeIf(entry -> entry.getValue().lastSeenMs < expiryCutoff);
    }

    private static final class BucketHolder {
        final Bucket bucket;
        volatile long lastSeenMs;

        BucketHolder(Bucket bucket, long lastSeenMs) {
            this.bucket = bucket;
            this.lastSeenMs = lastSeenMs;
        }
    }
}
