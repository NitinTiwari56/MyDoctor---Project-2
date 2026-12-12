package com.mydoctor.service.impl;

import com.mydoctor.dto.request.CreateUserAdminRequest;
import com.mydoctor.dto.request.RegisterAdminRequest;
import com.mydoctor.dto.request.UpdateAppointmentStatusAdminRequest;
import com.mydoctor.dto.response.AdminStatsResponse;
import com.mydoctor.dto.response.AdminUserResponse;
import com.mydoctor.dto.response.AppointmentResponse;
import com.mydoctor.dto.response.DoctorProfileResponse;
import com.mydoctor.dto.response.PaymentResponse;
import com.mydoctor.entity.*;
import com.mydoctor.enums.AppointmentStatus;
import com.mydoctor.enums.AppointmentType;
import com.mydoctor.enums.PaymentStatus;
import com.mydoctor.enums.Role;
import com.mydoctor.enums.SlotStatus;
import com.mydoctor.exception.BadRequestException;
import com.mydoctor.exception.ResourceNotFoundException;
import com.mydoctor.repository.*;
import com.mydoctor.security.UserDetailsImpl;
import com.mydoctor.service.AdminService;
import com.mydoctor.service.ChatbotContextCacheService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminServiceImpl implements AdminService {

    private final UserRepository userRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final AppointmentRepository appointmentRepository;
    private final PaymentRepository paymentRepository;
    private final TimeSlotRepository timeSlotRepository;
    private final PasswordEncoder passwordEncoder;
    private final ChatbotContextCacheService chatbotContextCacheService;

    @Override
    @Transactional(readOnly = true)
    public AdminStatsResponse getPlatformStats() {
        long totalUsers = userRepository.count();
        long totalPatients = userRepository.findByRole(Role.PATIENT).size();
        List<DoctorProfile> allDoctors = doctorProfileRepository.findAll();
        long totalDoctors = allDoctors.size();
        long activeDoctors = allDoctors.stream()
                .filter(d -> d.getUser() != null && d.getUser().isActive() && d.isVerified())
                .count();
        long pendingVerifications = allDoctors.stream()
                .filter(d -> !d.isVerified() && !"REJECTED".equalsIgnoreCase(d.getVerificationStatus()))
                .count();

        List<Appointment> allAppointments = appointmentRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        long totalAppointments = allAppointments.size();
        long pending = allAppointments.stream().filter(a -> a.getStatus() == AppointmentStatus.PENDING).count();
        long confirmed = allAppointments.stream().filter(a -> a.getStatus() == AppointmentStatus.CONFIRMED).count();
        long completed = allAppointments.stream().filter(a -> a.getStatus() == AppointmentStatus.COMPLETED).count();
        long cancelled = allAppointments.stream().filter(a -> a.getStatus() == AppointmentStatus.CANCELLED).count();
        long rejected = allAppointments.stream().filter(a -> a.getStatus() == AppointmentStatus.REJECTED).count();

        // Calculate real settled revenue without double-counting appointments whose Payment rows were created before appointment_id linking
        List<Payment> paidPayments = paymentRepository.findAll().stream()
                .filter(p -> p.getStatus() == PaymentStatus.PAID && p.getAmount() != null)
                .collect(Collectors.toList());

        Map<Long, Long> paidAmountByApptId = new HashMap<>();
        Map<String, Payment> paidByPaymentRef = new HashMap<>();
        Map<String, Payment> paidByOrderRef = new HashMap<>();
        Set<Long> matchedPaymentIds = new HashSet<>();

        for (Payment p : paidPayments) {
            long inr = p.getAmount() / 100L;
            if (p.getAppointment() != null && p.getAppointment().getId() != null) {
                paidAmountByApptId.merge(p.getAppointment().getId(), inr, Long::sum);
            }
            if (p.getRazorpayPaymentId() != null && !p.getRazorpayPaymentId().isBlank()) {
                paidByPaymentRef.put(p.getRazorpayPaymentId(), p);
            }
            if (p.getRazorpayOrderId() != null && !p.getRazorpayOrderId().isBlank()) {
                paidByOrderRef.put(p.getRazorpayOrderId(), p);
            }
        }

        Map<Long, Long> resolvedApptRevMap = new HashMap<>();
        for (Appointment a : allAppointments) {
            long rev = 0L;
            if (a.getId() != null && paidAmountByApptId.containsKey(a.getId())) {
                rev = paidAmountByApptId.get(a.getId());
                paidPayments.stream()
                        .filter(p -> p.getAppointment() != null && a.getId().equals(p.getAppointment().getId()))
                        .forEach(p -> matchedPaymentIds.add(p.getId()));
            } else if (a.getRazorpayPaymentId() != null && paidByPaymentRef.containsKey(a.getRazorpayPaymentId())) {
                Payment matched = paidByPaymentRef.get(a.getRazorpayPaymentId());
                rev = matched.getAmount() / 100L;
                matchedPaymentIds.add(matched.getId());
            } else if (a.getRazorpayOrderId() != null && paidByOrderRef.containsKey(a.getRazorpayOrderId())) {
                Payment matched = paidByOrderRef.get(a.getRazorpayOrderId());
                rev = matched.getAmount() / 100L;
                matchedPaymentIds.add(matched.getId());
            } else if (a.getStatus() == AppointmentStatus.COMPLETED
                    && !"PAID".equalsIgnoreCase(a.getPaymentStatus())
                    && a.getRazorpayPaymentId() == null
                    && a.getDoctor() != null) {
                Integer fee = a.getAppointmentType() == AppointmentType.HOME_VISIT
                        ? a.getDoctor().getConsultationFeeHome()
                        : a.getDoctor().getConsultationFeeClinic();
                rev = fee != null ? fee.longValue() : 0L;
            }
            if (a.getId() != null) {
                resolvedApptRevMap.put(a.getId(), rev);
            }
        }

        List<Payment> unmatchedPaidPayments = paidPayments.stream()
                .filter(p -> p.getId() == null || !matchedPaymentIds.contains(p.getId()))
                .collect(Collectors.toList());

        long appointmentsRevenue = resolvedApptRevMap.values().stream().mapToLong(Long::longValue).sum();
        long standalonePaidSum = unmatchedPaidPayments.stream().mapToLong(p -> p.getAmount() / 100L).sum();
        long totalRevenue = appointmentsRevenue + standalonePaidSum;

        // Specialization breakdown (real counts only)
        Map<String, Long> specializationStats = allDoctors.stream()
                .collect(Collectors.groupingBy(
                        d -> (d.getSpecialization() != null && !d.getSpecialization().isBlank()) ? d.getSpecialization() : "General",
                        Collectors.counting()
                ));

        // Appointment type breakdown (real counts only)
        Map<String, Long> appointmentTypeStats = allAppointments.stream()
                .collect(Collectors.groupingBy(
                        a -> a.getAppointmentType() != null ? a.getAppointmentType().name() : "CLINIC",
                        Collectors.counting()
                ));

        // Monthly revenue trend — 100% real database values (0 when no revenue in that month)
        Map<String, Long> monthlyRevenueTrend = new LinkedHashMap<>();
        java.time.LocalDate now = java.time.LocalDate.now();
        for (int i = 5; i >= 0; i--) {
            java.time.LocalDate monthDate = now.minusMonths(i);
            String monthName = monthDate.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.ENGLISH) + " " + monthDate.getYear();
            long monthApptRev = allAppointments.stream()
                    .filter(a -> a.getCreatedAt() != null
                            && a.getCreatedAt().getMonth() == monthDate.getMonth()
                            && a.getCreatedAt().getYear() == monthDate.getYear())
                    .mapToLong(a -> resolvedApptRevMap.getOrDefault(a.getId(), 0L))
                    .sum();
            long monthStandaloneRev = unmatchedPaidPayments.stream()
                    .filter(p -> p.getCreatedAt() != null
                            && p.getCreatedAt().getMonth() == monthDate.getMonth()
                            && p.getCreatedAt().getYear() == monthDate.getYear())
                    .mapToLong(p -> p.getAmount() / 100L)
                    .sum();
            monthlyRevenueTrend.put(monthName, monthApptRev + monthStandaloneRev);
        }

        // Daily appointment volume trend (last 7 days) — 100% real booking counts (0 when none)
        Map<String, Long> dailyAppointmentTrend = new LinkedHashMap<>();
        for (int i = 6; i >= 0; i--) {
            java.time.LocalDate day = now.minusDays(i);
            String dayLabel = day.getDayOfWeek().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.ENGLISH) + " " + day.getDayOfMonth();
            long dayCount = allAppointments.stream()
                    .filter(a -> a.getCreatedAt() != null && a.getCreatedAt().toLocalDate().isEqual(day))
                    .count();
            dailyAppointmentTrend.put(dayLabel, dayCount);
        }

        // Recent 10 appointments
        List<AppointmentResponse> recentAppointments = allAppointments.stream()
                .limit(10)
                .map(this::mapToAppointmentResponse)
                .collect(Collectors.toList());

        return AdminStatsResponse.builder()
                .totalUsers(totalUsers)
                .totalPatients(totalPatients)
                .totalDoctors(totalDoctors)
                .activeDoctors(activeDoctors)
                .pendingDoctorVerifications(pendingVerifications)
                .totalAppointments(totalAppointments)
                .pendingAppointments(pending)
                .confirmedAppointments(confirmed)
                .completedAppointments(completed)
                .cancelledAppointments(cancelled)
                .rejectedAppointments(rejected)
                .totalRevenue(totalRevenue)
                .specializationStats(specializationStats)
                .appointmentTypeStats(appointmentTypeStats)
                .monthlyRevenueTrend(monthlyRevenueTrend)
                .dailyAppointmentTrend(dailyAppointmentTrend)
                .recentAppointments(recentAppointments)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdminUserResponse> getAllUsers(Role role, Boolean active, String search) {
        List<User> users = userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));

        return users.stream()
                .filter(u -> role == null || u.getRole() == role)
                .filter(u -> active == null || u.isActive() == active)
                .filter(u -> {
                    if (search == null || search.trim().isEmpty()) return true;
                    String q = search.toLowerCase().trim();
                    boolean nameMatch = u.getFullName() != null && u.getFullName().toLowerCase().contains(q);
                    boolean emailMatch = u.getEmail() != null && u.getEmail().toLowerCase().contains(q);
                    boolean phoneMatch = u.getPhone() != null && u.getPhone().toLowerCase().contains(q);
                    return nameMatch || emailMatch || phoneMatch;
                })
                .map(this::mapToAdminUserResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public AdminUserResponse toggleUserStatus(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (user.getRole() == Role.ADMIN && user.isActive()) {
            Long currentAdminId = getCurrentAdminUserId();
            if (currentAdminId != null && currentAdminId.equals(user.getId())) {
                throw new BadRequestException("You cannot deactivate your own administrator account");
            }
            ensureNotLastActiveAdmin("deactivate");
        }

        user.setActive(!user.isActive());
        userRepository.save(user);
        if (user.getRole() == Role.DOCTOR) {
            chatbotContextCacheService.evictDoctorsCatalog();
        }
        return mapToAdminUserResponse(user);
    }

    @Override
    @Transactional
    public AdminUserResponse createUser(CreateUserAdminRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("Email is already registered: " + request.getEmail());
        }

        User user = User.builder()
                .fullName(request.getFullName())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone())
                .role(request.getRole())
                .active(true)
                .build();

        user = userRepository.save(user);

        if (request.getRole() == Role.DOCTOR) {
            DoctorProfile doctorProfile = DoctorProfile.builder()
                    .user(user)
                    .specialization(request.getSpecialization() != null && !request.getSpecialization().isBlank() ? request.getSpecialization() : "General Medicine")
                    .qualifications(request.getQualifications() != null ? request.getQualifications() : "MBBS")
                    .clinicAddress(request.getClinicAddress() != null ? request.getClinicAddress() : "")
                    .consultationFeeClinic(request.getConsultationFeeClinic() != null ? request.getConsultationFeeClinic() : 500)
                    .consultationFeeHome(request.getConsultationFeeHome() != null ? request.getConsultationFeeHome() : 800)
                    .bio(request.getBio())
                    .experienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 5.0)
                    .acceptsHomeVisits(request.getAcceptsHomeVisits() != null && request.getAcceptsHomeVisits())
                    .verified(true)
                    .verificationStatus("APPROVED")
                    .build();
            doctorProfileRepository.save(doctorProfile);
            user.setDoctorProfile(doctorProfile);
            chatbotContextCacheService.evictDoctorsCatalog();
        } else if (request.getRole() == Role.PATIENT) {
            PatientProfile patientProfile = PatientProfile.builder()
                    .user(user)
                    .gender(request.getGender())
                    .bloodGroup(request.getBloodGroup())
                    .address(request.getAddress())
                    .build();
            patientProfileRepository.save(patientProfile);
            user.setPatientProfile(patientProfile);
        }

        return mapToAdminUserResponse(user);
    }

    @Override
    @Transactional
    public AdminUserResponse registerAdmin(RegisterAdminRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BadRequestException("Email is already registered: " + normalizedEmail);
        }

        User admin = User.builder()
                .fullName(request.getFullName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone().trim())
                .role(Role.ADMIN)
                .active(true)
                .build();

        admin = userRepository.save(admin);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = (auth != null && auth.getName() != null) ? auth.getName() : "system";
        log.info(">> Audit: Administrator [{}] registered new administrator [{}]", actor, admin.getEmail());

        return mapToAdminUserResponse(admin);
    }

    @Override
    @Transactional
    public void deleteUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (user.getRole() == Role.ADMIN) {
            Long currentAdminId = getCurrentAdminUserId();
            if (currentAdminId != null && currentAdminId.equals(user.getId())) {
                throw new BadRequestException("You cannot delete your own administrator account");
            }
            if (user.isActive()) {
                ensureNotLastActiveAdmin("delete");
            }
        }

        Role deletedRole = user.getRole();
        Long deletedId = user.getId();
        userRepository.delete(user);
        if (deletedRole == Role.DOCTOR) {
            chatbotContextCacheService.evictDoctorsCatalog();
            chatbotContextCacheService.evictAllPatientAppointments();
        } else if (deletedRole == Role.PATIENT) {
            chatbotContextCacheService.evictPatientAppointments(deletedId);
        }
    }

    private long resolveRealAppointmentRevenue(Appointment a, Map<Long, Long> paidAmountByApptId) {
        if (a.getId() != null && paidAmountByApptId.containsKey(a.getId())) {
            return paidAmountByApptId.get(a.getId());
        }
        if (a.getStatus() == AppointmentStatus.COMPLETED && a.getDoctor() != null) {
            Integer fee = a.getAppointmentType() == AppointmentType.HOME_VISIT
                    ? a.getDoctor().getConsultationFeeHome()
                    : a.getDoctor().getConsultationFeeClinic();
            return fee != null ? fee.longValue() : 0L;
        }
        return 0L;
    }

    private Long getCurrentAdminUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserDetailsImpl userDetails) {
            return userDetails.getId();
        }
        return null;
    }

    private void ensureNotLastActiveAdmin(String action) {
        long activeAdmins = userRepository.findByRoleAndActive(Role.ADMIN, true).size();
        if (activeAdmins <= 1) {
            throw new BadRequestException("Cannot " + action + " the last active administrator account");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<DoctorProfileResponse> getAllDoctors(String search, String specialization) {
        List<DoctorProfile> doctors = doctorProfileRepository.findAll();

        return doctors.stream()
                .filter(d -> {
                    if (specialization == null || specialization.trim().isEmpty() || specialization.equalsIgnoreCase("ALL")) {
                        return true;
                    }
                    return d.getSpecialization() != null && d.getSpecialization().equalsIgnoreCase(specialization.trim());
                })
                .filter(d -> {
                    if (search == null || search.trim().isEmpty()) return true;
                    String q = search.toLowerCase().trim();
                    boolean nameMatch = d.getUser() != null && d.getUser().getFullName() != null && d.getUser().getFullName().toLowerCase().contains(q);
                    boolean specMatch = d.getSpecialization() != null && d.getSpecialization().toLowerCase().contains(q);
                    boolean clinicMatch = d.getClinicAddress() != null && d.getClinicAddress().toLowerCase().contains(q);
                    return nameMatch || specMatch || clinicMatch;
                })
                .map(this::mapToDoctorResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public DoctorProfileResponse toggleDoctorStatus(Long doctorId) {
        DoctorProfile doctor = doctorProfileRepository.findById(doctorId)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor profile not found: " + doctorId));
        User user = doctor.getUser();
        user.setActive(!user.isActive());
        userRepository.save(user);
        chatbotContextCacheService.evictDoctorsCatalog();
        return mapToDoctorResponse(doctor);
    }

    @Override
    @Transactional
    public DoctorProfileResponse verifyDoctor(Long doctorId, com.mydoctor.dto.request.DoctorVerificationRequest request) {
        DoctorProfile doctor = doctorProfileRepository.findById(doctorId)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor profile not found: " + doctorId));

        String rawStatus = request.getStatus() != null ? request.getStatus().trim().toUpperCase() : "PENDING";
        String normalizedStatus;
        if ("APPROVED".equals(rawStatus)) {
            normalizedStatus = "APPROVED";
        } else if ("REJECTED".equals(rawStatus)) {
            normalizedStatus = "REJECTED";
        } else {
            normalizedStatus = "PENDING";
        }

        doctor.setVerified("APPROVED".equals(normalizedStatus));
        doctor.setVerificationStatus(normalizedStatus);
        doctorProfileRepository.save(doctor);
        chatbotContextCacheService.evictDoctorsCatalog();
        return mapToDoctorResponse(doctor);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAllAppointments(AppointmentStatus status, AppointmentType type, String search) {
        List<Appointment> list = appointmentRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));

        return list.stream()
                .filter(a -> status == null || a.getStatus() == status)
                .filter(a -> type == null || a.getAppointmentType() == type)
                .filter(a -> {
                    if (search == null || search.trim().isEmpty()) return true;
                    String q = search.toLowerCase().trim();
                    boolean pMatch = a.getPatient() != null && a.getPatient().getUser() != null
                            && a.getPatient().getUser().getFullName().toLowerCase().contains(q);
                    boolean dMatch = a.getDoctor() != null && a.getDoctor().getUser() != null
                            && a.getDoctor().getUser().getFullName().toLowerCase().contains(q);
                    boolean reasonMatch = a.getReasonForVisit() != null && a.getReasonForVisit().toLowerCase().contains(q);
                    boolean sympMatch = a.getSymptoms() != null && a.getSymptoms().toLowerCase().contains(q);
                    return pMatch || dMatch || reasonMatch || sympMatch;
                })
                .map(this::mapToAppointmentResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public AppointmentResponse updateAppointmentStatus(Long appointmentId, UpdateAppointmentStatusAdminRequest request) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found: " + appointmentId));

        AppointmentStatus oldStatus = appointment.getStatus();
        AppointmentStatus newStatus = request.getStatus();

        appointment.setStatus(newStatus);
        if (request.getDoctorNotes() != null) {
            appointment.setDoctorNotes(request.getDoctorNotes());
        }
        if (request.getRejectionReason() != null) {
            appointment.setRejectionReason(request.getRejectionReason());
        }

        // Release slot if cancelled or rejected
        if ((newStatus == AppointmentStatus.CANCELLED || newStatus == AppointmentStatus.REJECTED)
                && appointment.getTimeSlot() != null) {
            TimeSlot slot = appointment.getTimeSlot();
            slot.setStatus(SlotStatus.AVAILABLE);
            timeSlotRepository.save(slot);
        } else if (newStatus == AppointmentStatus.CONFIRMED && appointment.getTimeSlot() != null) {
            TimeSlot slot = appointment.getTimeSlot();
            slot.setStatus(SlotStatus.BOOKED);
            timeSlotRepository.save(slot);
        }

        appointmentRepository.save(appointment);
        if (appointment.getPatient() != null && appointment.getPatient().getUser() != null) {
            chatbotContextCacheService.evictPatientAppointments(appointment.getPatient().getUser().getId());
        }
        return mapToAppointmentResponse(appointment);
    }

    @Override
    @Transactional
    public void deleteAppointment(Long appointmentId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found: " + appointmentId));

        Long patientUserId = (appointment.getPatient() != null && appointment.getPatient().getUser() != null)
                ? appointment.getPatient().getUser().getId()
                : null;

        if (appointment.getTimeSlot() != null) {
            TimeSlot slot = appointment.getTimeSlot();
            slot.setStatus(SlotStatus.AVAILABLE);
            timeSlotRepository.save(slot);
        }
        appointmentRepository.delete(appointment);
        chatbotContextCacheService.evictPatientAppointments(patientUserId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentResponse> getAllPayments() {
        return paymentRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .filter(p -> p.getStatus() == PaymentStatus.PAID)
                .map(this::mapToPaymentResponse)
                .collect(Collectors.toList());
    }

    private PaymentResponse mapToPaymentResponse(Payment p) {
        PaymentResponse.PaymentResponseBuilder builder = PaymentResponse.builder()
                .id(p.getId())
                .razorpayOrderId(p.getRazorpayOrderId())
                .razorpayPaymentId(p.getRazorpayPaymentId())
                .amount(p.getAmount())
                .currency(p.getCurrency())
                .status(p.getStatus())
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt());

        if (p.getAppointment() != null) {
            Appointment appt = p.getAppointment();
            builder.appointmentId(appt.getId());
            if (appt.getPatient() != null && appt.getPatient().getUser() != null) {
                builder.patientName(appt.getPatient().getUser().getFullName());
            }
            if (appt.getDoctor() != null && appt.getDoctor().getUser() != null) {
                builder.doctorName(appt.getDoctor().getUser().getFullName());
            }
            if (appt.getAppointmentType() != null) {
                builder.appointmentType(appt.getAppointmentType().name());
            }
        }

        return builder.build();
    }

    // ── Helper mappers ─────────────────────────────────────────────────────────

    private AdminUserResponse mapToAdminUserResponse(User u) {
        AdminUserResponse.AdminUserResponseBuilder builder = AdminUserResponse.builder()
                .id(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .role(u.getRole())
                .active(u.isActive())
                .createdAt(u.getCreatedAt());

        if (u.getRole() == Role.DOCTOR && u.getDoctorProfile() != null) {
            DoctorProfile dp = u.getDoctorProfile();
            builder.doctorProfileId(dp.getId())
                    .specialization(dp.getSpecialization())
                    .qualifications(dp.getQualifications())
                    .clinicAddress(dp.getClinicAddress())
                    .consultationFeeClinic(dp.getConsultationFeeClinic())
                    .consultationFeeHome(dp.getConsultationFeeHome())
                    .experienceYears(dp.getExperienceYears())
                    .acceptsHomeVisits(dp.isAcceptsHomeVisits());

            if (dp.getAppointments() != null) {
                builder.appointmentCount(dp.getAppointments().size());
            }
        } else if (u.getRole() == Role.PATIENT && u.getPatientProfile() != null) {
            PatientProfile pp = u.getPatientProfile();
            builder.patientProfileId(pp.getId())
                    .gender(pp.getGender())
                    .bloodGroup(pp.getBloodGroup())
                    .address(pp.getAddress());
        }

        return builder.build();
    }

    private DoctorProfileResponse mapToDoctorResponse(DoctorProfile d) {
        long totalRatings = appointmentRepository.countRatingsByDoctor(d);
        Double rawAvg = totalRatings > 0 ? appointmentRepository.getAverageRatingByDoctor(d) : null;
        Double roundedAvg = rawAvg != null ? Math.round(rawAvg * 10.0) / 10.0 : null;

        return DoctorProfileResponse.builder()
                .userId(d.getUser() != null ? d.getUser().getId() : null)
                .doctorProfileId(d.getId())
                .fullName(d.getUser() != null ? d.getUser().getFullName() : null)
                .email(d.getUser() != null ? d.getUser().getEmail() : null)
                .phone(d.getUser() != null ? d.getUser().getPhone() : null)
                .specialization(d.getSpecialization())
                .qualifications(d.getQualifications())
                .clinicAddress(d.getClinicAddress())
                .consultationFeeClinic(d.getConsultationFeeClinic())
                .consultationFeeHome(d.getConsultationFeeHome())
                .bio(d.getBio())
                .experienceYears(d.getExperienceYears())
                .acceptsHomeVisits(d.isAcceptsHomeVisits())
                .profilePictureUrl(d.getProfilePictureUrl())
                .medicalLicenseNumber(d.getMedicalLicenseNumber())
                .verified(d.isVerified())
                .verificationStatus(d.getVerificationStatus() != null ? d.getVerificationStatus() : (d.isVerified() ? "APPROVED" : "PENDING"))
                .averageRating(roundedAvg)
                .totalRatings(totalRatings)
                .build();
    }

    private AppointmentResponse mapToAppointmentResponse(Appointment a) {
        AppointmentResponse.AppointmentResponseBuilder builder = AppointmentResponse.builder()
                .id(a.getId())
                .appointmentType(a.getAppointmentType())
                .status(a.getStatus())
                .reasonForVisit(a.getReasonForVisit())
                .symptoms(a.getSymptoms())
                .patientAddress(a.getPatientAddress())
                .doctorNotes(a.getDoctorNotes())
                .rejectionReason(a.getRejectionReason())
                .paymentStatus(a.getPaymentStatus())
                .razorpayPaymentId(a.getRazorpayPaymentId())
                .createdAt(a.getCreatedAt());

        if (a.getPatient() != null) {
            builder.patientId(a.getPatient().getId());
            if (a.getPatient().getUser() != null) {
                builder.patientName(a.getPatient().getUser().getFullName())
                       .patientPhone(a.getPatient().getUser().getPhone());
            }
        }

        if (a.getDoctor() != null) {
            builder.doctorId(a.getDoctor().getId())
                   .doctorSpecialization(a.getDoctor().getSpecialization());
            if (a.getDoctor().getUser() != null) {
                builder.doctorName(a.getDoctor().getUser().getFullName());
            }
        }

        if (a.getTimeSlot() != null) {
            builder.timeSlotId(a.getTimeSlot().getId())
                   .appointmentDate(a.getTimeSlot().getSlotDate())
                   .startTime(a.getTimeSlot().getStartTime())
                   .endTime(a.getTimeSlot().getEndTime());
        }

        return builder.build();
    }
}
