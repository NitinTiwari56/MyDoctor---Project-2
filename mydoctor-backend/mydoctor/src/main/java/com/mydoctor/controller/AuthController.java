package com.mydoctor.controller;

import com.mydoctor.dto.request.LoginRequest;
import com.mydoctor.dto.request.RegisterRequest;
import com.mydoctor.dto.response.ApiResponse;
import com.mydoctor.dto.response.AuthResponse;
import com.mydoctor.security.LoginRateLimiterService;
import com.mydoctor.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final LoginRateLimiterService loginRateLimiterService;

    /**
     * POST /api/auth/register
     * Register a new user (PATIENT or DOCTOR) — not rate-limited by login bucket
     */
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Registration successful", response));
    }

    /**
     * POST /api/auth/login
     * Authenticate and receive JWT token.
     * Rate-limited via Bucket4j to 5 requests per 10 minutes per client IP.
     */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {
        long remaining = loginRateLimiterService.consumeOrThrow(httpRequest);
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok()
                .header("X-Rate-Limit-Remaining", String.valueOf(remaining))
                .body(ApiResponse.success("Login successful", response));
    }
}
