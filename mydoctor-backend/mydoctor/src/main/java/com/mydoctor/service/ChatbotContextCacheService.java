package com.mydoctor.service;

import com.mydoctor.config.CacheConfig;
import com.mydoctor.dto.response.AppointmentResponse;
import com.mydoctor.dto.response.DoctorProfileResponse;
import com.mydoctor.entity.Appointment;
import com.mydoctor.entity.DoctorProfile;
import com.mydoctor.repository.AppointmentRepository;
import com.mydoctor.repository.DoctorProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * In-memory caching facade for AI Health Assistant context.
 * Eliminates repetitive per-message SQL & N+1 queries while keeping data
 * fresh via immediate write-through eviction + periodic TTL refresh.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ChatbotContextCacheService {

    private final DoctorProfileRepository doctorProfileRepository;
    private final AppointmentRepository appointmentRepository;
    private final CacheManager cacheManager;

    @Cacheable(value = CacheConfig.DOCTORS_CACHE, key = "'all'")
    @Transactional(readOnly = true)
    public List<DoctorProfileResponse> getVerifiedActiveDoctors() {
        List<DoctorProfileResponse> catalog = doctorProfileRepository.findAllActiveVerifiedWithUser()
                .stream()
                .map(this::mapToDoctorResponse)
                .toList();
        log.debug(">> [ChatbotCache] Loaded & cached {} verified active doctors from MySQL", catalog.size());
        return catalog;
    }

    @Cacheable(value = CacheConfig.PATIENT_APPTS_CACHE, key = "#patientUserId")
    @Transactional(readOnly = true)
    public List<AppointmentResponse> getPatientActiveAppointments(Long patientUserId) {
        List<AppointmentResponse> activeAppts = appointmentRepository
                .findActiveAppointmentsByPatientUserId(patientUserId)
                .stream()
                .map(this::mapToAppointmentResponse)
                .toList();
        log.debug(">> [ChatbotCache] Loaded & cached {} active appointments for patientUserId={}",
                activeAppts.size(), patientUserId);
        return activeAppts;
    }

    @CacheEvict(value = CacheConfig.DOCTORS_CACHE, allEntries = true)
    public void evictDoctorsCatalog() {
        log.debug(">> [ChatbotCache] Evicted verified doctors catalog cache");
    }

    public void evictPatientAppointments(Long patientUserId) {
        if (patientUserId == null) {
            return;
        }
        Cache cache = cacheManager.getCache(CacheConfig.PATIENT_APPTS_CACHE);
        if (cache != null) {
            cache.evict(patientUserId);
            log.debug(">> [ChatbotCache] Evicted active appointments cache for patientUserId={}", patientUserId);
        }
    }

    @CacheEvict(value = CacheConfig.PATIENT_APPTS_CACHE, allEntries = true)
    public void evictAllPatientAppointments() {
        log.debug(">> [ChatbotCache] Evicted all patient active appointments caches");
    }

    /**
     * Safety TTL refresh so external DB edits also clear automatically.
     */
    @Scheduled(
            fixedDelayString = "${app.chatbot.cache-ttl-ms:600000}",
            initialDelayString = "${app.chatbot.cache-ttl-ms:600000}"
    )
    public void scheduledTtlRefresh() {
        Cache docCache = cacheManager.getCache(CacheConfig.DOCTORS_CACHE);
        if (docCache != null) {
            docCache.clear();
        }
        Cache apptCache = cacheManager.getCache(CacheConfig.PATIENT_APPTS_CACHE);
        if (apptCache != null) {
            apptCache.clear();
        }
        log.debug(">> [ChatbotCache] Periodic TTL refresh cleared chatbot caches");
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
                .verificationStatus(d.getVerificationStatus())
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
                .createdAt(a.getCreatedAt());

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
