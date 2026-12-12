package com.mydoctor.config;

import com.mydoctor.entity.Payment;
import com.mydoctor.entity.User;
import com.mydoctor.enums.PaymentStatus;
import com.mydoctor.enums.Role;
import com.mydoctor.repository.PaymentRepository;
import com.mydoctor.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.bootstrap.enabled:true}")
    private boolean bootstrapEnabled;

    @Value("${app.admin.bootstrap.name:Platform Administrator}")
    private String adminName;

    @Value("${app.admin.bootstrap.email:admin@mydoctor.com}")
    private String adminEmail;

    @Value("${app.admin.bootstrap.password:Admin@123}")
    private String adminPassword;

    @Value("${app.admin.bootstrap.phone:+91 98765 43210}")
    private String adminPhone;

    @Override
    public void run(String... args) {
        // Purge any legacy abandoned checkout orders (CREATED) that never completed payment
        List<Payment> uncompletedOrders = paymentRepository.findAll().stream()
                .filter(p -> p.getStatus() != PaymentStatus.PAID)
                .toList();
        if (!uncompletedOrders.isEmpty()) {
            paymentRepository.deleteAll(uncompletedOrders);
            log.info(">> Cleaned up {} uncompleted/abandoned payment order record(s).", uncompletedOrders.size());
        }

        if (!bootstrapEnabled) {
            return;
        }

        // Only bootstrap when NO administrator account exists yet in the database
        if (!userRepository.findByRole(Role.ADMIN).isEmpty()) {
            return;
        }

        String normalizedEmail = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            log.warn(">> Admin bootstrap skipped: email '{}' is already registered under another role.", normalizedEmail);
            return;
        }

        User admin = User.builder()
                .fullName(adminName.trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(adminPassword))
                .phone(adminPhone.trim())
                .role(Role.ADMIN)
                .active(true)
                .build();

        userRepository.save(admin);
        log.info(">> Initial Super-Administrator bootstrapped for email: {}", normalizedEmail);
    }
}
