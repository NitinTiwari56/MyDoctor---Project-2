package com.mydoctor.dto.response;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class PatientProfileResponse {
    private Long userId;
    private Long patientProfileId;
    private String fullName;
    private String email;
    private String phone;
    private LocalDate dateOfBirth;
    private String gender;
    private String bloodGroup;
    private String address;
    private String emergencyContactName;
    private String emergencyContactPhone;
    private String medicalHistory;
    private String allergies;
    private String pastDiseases;
    private String currentMedications;
    private Double heightCm;
    private Double weightKg;
    private LocalDateTime memberSince;
}
