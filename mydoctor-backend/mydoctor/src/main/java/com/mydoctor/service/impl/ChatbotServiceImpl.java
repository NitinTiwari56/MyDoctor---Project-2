package com.mydoctor.service.impl;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mydoctor.dto.request.ChatMessageRequest;
import com.mydoctor.dto.response.AppointmentResponse;
import com.mydoctor.dto.response.ChatbotResponse;
import com.mydoctor.dto.response.DoctorProfileResponse;
import com.mydoctor.entity.User;
import com.mydoctor.exception.ResourceNotFoundException;
import com.mydoctor.repository.UserRepository;
import com.mydoctor.service.ChatbotContextCacheService;
import com.mydoctor.service.ChatbotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ChatbotServiceImpl implements ChatbotService {

    private final UserRepository userRepository;
    private final ChatbotContextCacheService chatbotContextCacheService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired(required = false)
    private ChatClient chatClient;

    @Override
    public ChatbotResponse processPatientMessage(Long patientUserId, ChatMessageRequest request) {
        String fullName = userRepository.findById(patientUserId)
                .map(User::getFullName)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + patientUserId));
        return processPatientMessage(patientUserId, fullName, request);
    }

    @Override
    public ChatbotResponse processPatientMessage(Long patientUserId, String patientFullName, ChatMessageRequest request) {
        String patientName = (patientFullName != null && !patientFullName.isBlank()) ? patientFullName : "Patient";
        String userMsg = request.getMessage().trim();

        // 1. Read patient's active (PENDING / CONFIRMED) appointments from in-memory cache (0 SQL queries on hit)
        List<AppointmentResponse> pendingResponses = chatbotContextCacheService.getPatientActiveAppointments(patientUserId);

        // 2. Read verified active doctors catalog from shared in-memory cache (0 SQL queries on hit)
        List<DoctorProfileResponse> allActiveDoctors = chatbotContextCacheService.getVerifiedActiveDoctors();

        // 3. Attempt AI-driven intent-based triage via Spring AI LLM (no DB connection held open during LLM HTTP call)
        if (chatClient != null) {
            try {
                ChatbotResponse aiResponse = executeSpringAiTriage(
                        userMsg,
                        patientName,
                        pendingResponses,
                        allActiveDoctors,
                        request.getHistory()
                );
                if (aiResponse != null) {
                    return aiResponse;
                }
            } catch (Throwable ex) {
                log.warn("Spring AI remote reasoning error (falling back to built-in clinical intelligence): {}", ex.getMessage());
            }
        }

        // 4. Resilient clinical fallback engine if AI client is offline/unconfigured
        return processClinicalFallback(userMsg, patientName, pendingResponses, allActiveDoctors, request.getHistory());
    }

    // ── AI Engine: Intent-Specific Modular Execution ───────────────────────────

    private ChatbotResponse executeSpringAiTriage(
            String userMsg,
            String patientName,
            List<AppointmentResponse> pendingAppts,
            List<DoctorProfileResponse> allActiveDoctors,
            List<ChatMessageRequest.ChatHistoryItem> history) {

        String doctorsCatalog = formatDoctorsForAiPrompt(allActiveDoctors);
        String appointmentsDetails = formatAppointmentsForAiPrompt(pendingAppts);

        String systemPrompt = String.format("""
                You are MyDoctor Clinical AI, an expert medical and healthcare appointment assistant.
                Patient Name: %s
                Total Pending/Confirmed Appointments Count: %d
                Patient's Real Appointments in Database:
                %s

                === ACTIVE VERIFIED DOCTORS AVAILABLE IN DATABASE ===
                %s

                === CRITICAL RULE: PERFORM ONLY THE SPECIFIC TASK THE PATIENT ASKED FOR ===
                Do NOT dump all features together in every response. Examine the patient's current message and recent conversation history, determine their exact INTENT, and execute ONLY that task:

                1. INTENT "APPOINTMENT_INQUIRY":
                   - When to choose: Patient asks about their appointments, bookings, pending visits, schedule, or when their next visit is (e.g. "tell me about my appointments", "do I have any pending visits?", "when is my visit?").
                   - Your action: Provide a clear update on their appointments based on the data above.
                   - Fields to set:
                     * "intent": "APPOINTMENT_INQUIRY"
                     * "includeAppointments": true
                     * "recommendedDoctorIds": [] (MUST BE EMPTY - do not show doctor cards)
                     * "predictedConditions": [] (MUST BE EMPTY - do not predict diseases)
                     * "identifiedSymptoms": [] (MUST BE EMPTY)
                     * "recommendedSpecialty": null

                2. INTENT "DOCTOR_RECOMMENDATION":
                   - When to choose: Patient explicitly asks to recommend, find, or book a doctor (e.g. "recommend me a doctor", "who should I consult?", "find a specialist for my condition", "which doctor should I see for this?").
                   - Your action: Review the conversation history and current message to identify what symptoms or condition they discussed. Find the appropriate medical specialty. Then select the 1 to 3 best matching doctors from the ACTIVE VERIFIED DOCTORS list above and return their exact Doctor IDs.
                   - Fields to set:
                     * "intent": "DOCTOR_RECOMMENDATION"
                     * "recommendedDoctorIds": [exact Doctor IDs chosen from above]
                     * "recommendedSpecialty": "Specialty Name"
                     * "includeAppointments": false
                     * "predictedConditions": [] (leave empty unless they explicitly also asked for diagnosis in the same prompt)
                     * "identifiedSymptoms": []

                3. INTENT "SYMPTOM_DIAGNOSIS":
                   - When to choose: Patient describes their symptoms, pain, discomfort, or asks what disease or condition they might have (e.g. "I have chest tightness and breathlessness", "I have an itchy red skin rash", "what could this headache mean?").
                   - Your action:
                     a) Extract the symptoms in "identifiedSymptoms".
                     b) Predict 2 to 4 potential conditions/diseases in "predictedConditions" (differential triage).
                     c) Identify the "recommendedSpecialty".
                     d) Evaluate emergency risk in "isEmergency".
                     e) In "reply", explain the symptoms, possible causes with reassurance (disclaimer: preliminary AI assessment, not a formal diagnosis), and guide them that they can ask for doctor recommendations or book a specialist whenever they are ready.
                   - Fields to set:
                     * "intent": "SYMPTOM_DIAGNOSIS"
                     * "identifiedSymptoms": ["Symptom 1", "Symptom 2"]
                     * "predictedConditions": ["Condition 1", "Condition 2"]
                     * "recommendedSpecialty": "Specialty Name"
                     * "isEmergency": true/false
                     * "recommendedDoctorIds": [] (KEEP EMPTY - wait for the patient to ask for doctor recommendations, UNLESS it is an emergency)
                     * "includeAppointments": false

                4. INTENT "GENERAL_CHAT":
                   - When to choose: Greetings ("hi", "hello"), platform questions, general pleasantries.
                   - Your action: Friendly response explaining how you can help (analyze symptoms, recommend verified specialists, or check appointment schedules).
                   - Fields to set:
                     * "intent": "GENERAL_CHAT"
                     * "includeAppointments": false
                     * "recommendedDoctorIds": []
                     * "predictedConditions": []
                     * "identifiedSymptoms": []
                     * "recommendedSpecialty": null

                === RESPONSE FORMAT ===
                You MUST respond ONLY with a valid JSON object (no extra text, no markdown outside the JSON):
                {
                  "intent": "APPOINTMENT_INQUIRY" | "DOCTOR_RECOMMENDATION" | "SYMPTOM_DIAGNOSIS" | "GENERAL_CHAT",
                  "identifiedSymptoms": [],
                  "predictedConditions": [],
                  "recommendedSpecialty": "Specialty or null",
                  "isEmergency": false,
                  "recommendedDoctorIds": [],
                  "includeAppointments": false,
                  "suggestionChips": ["Quick chip 1", "Quick chip 2"],
                  "reply": "Conversational reply tailored strictly to this specific task..."
                }
                """,
                patientName,
                pendingAppts.size(),
                appointmentsDetails,
                doctorsCatalog
        );

        List<Message> messages = new ArrayList<>();
        messages.add(new SystemMessage(systemPrompt));

        if (history != null) {
            for (ChatMessageRequest.ChatHistoryItem item : history) {
                if ("user".equalsIgnoreCase(item.getRole())) {
                    messages.add(new UserMessage(item.getContent()));
                } else if ("assistant".equalsIgnoreCase(item.getRole())) {
                    messages.add(new AssistantMessage(item.getContent()));
                }
            }
        }
        messages.add(new UserMessage(userMsg));

        Prompt prompt = new Prompt(messages);
        var chatResponse = chatClient.call(prompt);

        if (chatResponse == null || chatResponse.getResult() == null || chatResponse.getResult().getOutput() == null) {
            return null;
        }

        String rawContent = chatResponse.getResult().getOutput().getContent();
        AiTriageResult aiResult = parseAiResponse(rawContent);

        if (aiResult == null) {
            return null;
        }

        String intent = aiResult.getIntent() != null ? aiResult.getIntent().toUpperCase() : "GENERAL_CHAT";
        boolean isEmergency = Boolean.TRUE.equals(aiResult.getIsEmergency());

        // 1. Doctor selection: ONLY include if intent is DOCTOR_RECOMMENDATION or EMERGENCY
        List<DoctorProfileResponse> matchedDoctors = Collections.emptyList();
        if ("DOCTOR_RECOMMENDATION".equals(intent) || isEmergency || (aiResult.getRecommendedDoctorIds() != null && !aiResult.getRecommendedDoctorIds().isEmpty())) {
            matchedDoctors = resolveDoctorsByIdsOrSpecialty(aiResult.getRecommendedDoctorIds(), aiResult.getRecommendedSpecialty(), allActiveDoctors);
        }

        // 2. Appointments: ONLY include if intent is APPOINTMENT_INQUIRY or includeAppointments == true
        List<AppointmentResponse> apptsToShow = (Boolean.TRUE.equals(aiResult.getIncludeAppointments()) || "APPOINTMENT_INQUIRY".equals(intent))
                ? pendingAppts
                : Collections.emptyList();

        // 3. Symptoms & Predicted Conditions: ONLY include if intent is SYMPTOM_DIAGNOSIS or EMERGENCY
        List<String> symptomsToShow = ("SYMPTOM_DIAGNOSIS".equals(intent) || isEmergency) && aiResult.getIdentifiedSymptoms() != null
                ? aiResult.getIdentifiedSymptoms()
                : Collections.emptyList();

        List<String> conditionsToShow = ("SYMPTOM_DIAGNOSIS".equals(intent) || isEmergency) && aiResult.getPredictedConditions() != null
                ? aiResult.getPredictedConditions()
                : Collections.emptyList();

        String specialtyToShow = ("SYMPTOM_DIAGNOSIS".equals(intent) || "DOCTOR_RECOMMENDATION".equals(intent) || isEmergency)
                ? aiResult.getRecommendedSpecialty()
                : null;

        List<String> chips = (aiResult.getSuggestionChips() != null && !aiResult.getSuggestionChips().isEmpty())
                ? aiResult.getSuggestionChips()
                : buildContextualSuggestions(intent, specialtyToShow, pendingAppts.size());

        return ChatbotResponse.builder()
                .reply(aiResult.getReply() != null ? aiResult.getReply() : "How can I assist you with your health today?")
                .recommendedSpecialty(specialtyToShow)
                .symptomsIdentified(String.join(", ", symptomsToShow))
                .identifiedSymptoms(symptomsToShow)
                .predictedConditions(conditionsToShow)
                .recommendedDoctors(matchedDoctors)
                .pendingAppointments(apptsToShow)
                .quickSuggestions(chips)
                .suggestionChips(chips)
                .isEmergency(isEmergency)
                .emergencyAlert(isEmergency)
                .build();
    }

    private List<DoctorProfileResponse> resolveDoctorsByIdsOrSpecialty(
            List<Long> requestedIds,
            String specialty,
            List<DoctorProfileResponse> allActiveDoctors) {

        List<DoctorProfileResponse> result = new ArrayList<>();
        if (requestedIds != null && !requestedIds.isEmpty()) {
            Map<Long, DoctorProfileResponse> docMap = allActiveDoctors.stream()
                    .collect(Collectors.toMap(DoctorProfileResponse::getDoctorProfileId, d -> d, (a, b) -> a));

            for (Long docId : requestedIds) {
                DoctorProfileResponse doc = docMap.get(docId);
                if (doc != null) {
                    result.add(doc);
                }
            }
        }

        if (result.isEmpty() && specialty != null && !specialty.isBlank()) {
            result = findBestDoctorsForSpecialty(allActiveDoctors, specialty);
        }

        return result;
    }

    private String formatDoctorsForAiPrompt(List<DoctorProfileResponse> doctors) {
        if (doctors == null || doctors.isEmpty()) {
            return "No verified doctors currently registered in the database.";
        }
        StringBuilder sb = new StringBuilder();
        for (DoctorProfileResponse d : doctors) {
            String name = (d.getFullName() != null && !d.getFullName().isBlank()) ? d.getFullName() : "Specialist";
            sb.append(String.format("• Doctor ID: %d | Name: Dr. %s | Specialization: %s | Experience: %.0f years | Qualifications: %s | Fee: ₹%d | Home Visits: %s | Bio: %s\n",
                    d.getDoctorProfileId(),
                    name,
                    d.getSpecialization() != null ? d.getSpecialization() : "General Medicine",
                    d.getExperienceYears() != null ? d.getExperienceYears() : 0.0,
                    d.getQualifications() != null ? d.getQualifications() : "MBBS",
                    d.getConsultationFeeClinic() != null ? d.getConsultationFeeClinic() : 500,
                    d.isAcceptsHomeVisits() ? "Available" : "No",
                    (d.getBio() != null && !d.getBio().isBlank()) ? d.getBio() : "General Clinical Practitioner"
            ));
        }
        return sb.toString();
    }

    private String formatAppointmentsForAiPrompt(List<AppointmentResponse> pendingAppts) {
        if (pendingAppts == null || pendingAppts.isEmpty()) {
            return "The patient currently has NO pending or confirmed appointments.";
        }
        StringBuilder sb = new StringBuilder();
        int count = 1;
        for (AppointmentResponse a : pendingAppts) {
            sb.append(String.format("%d. Dr. %s (%s) on %s at %s | Status: %s | Type: %s\n",
                    count++,
                    a.getDoctorName() != null ? a.getDoctorName() : "Doctor",
                    a.getDoctorSpecialization() != null ? a.getDoctorSpecialization() : "General Consultant",
                    a.getAppointmentDate() != null ? a.getAppointmentDate() : "Scheduled date",
                    a.getStartTime() != null ? a.getStartTime() : "Time slot",
                    a.getStatus(),
                    a.getAppointmentType() != null ? a.getAppointmentType() : "Clinic"
            ));
        }
        return sb.toString();
    }

    private AiTriageResult parseAiResponse(String content) {
        if (content == null || content.isBlank()) {
            return null;
        }
        try {
            String clean = content.trim();
            if (clean.contains("```json")) {
                int start = clean.indexOf("```json") + 7;
                int end = clean.lastIndexOf("```");
                if (end > start) {
                    clean = clean.substring(start, end).trim();
                }
            } else if (clean.contains("```")) {
                int start = clean.indexOf("```") + 3;
                int end = clean.lastIndexOf("```");
                if (end > start) {
                    clean = clean.substring(start, end).trim();
                }
            }

            int firstBrace = clean.indexOf('{');
            int lastBrace = clean.lastIndexOf('}');
            if (firstBrace != -1 && lastBrace > firstBrace) {
                clean = clean.substring(firstBrace, lastBrace + 1);
            }

            return objectMapper.readValue(clean, AiTriageResult.class);
        } catch (Exception ex) {
            log.warn("Could not parse AI JSON output: {}. Raw: {}", ex.getMessage(), content);
            return null;
        }
    }

    // ── Resilient Fallback Engine with Intent Routing ──────────────────────────

    private ChatbotResponse processClinicalFallback(
            String userMsg,
            String patientName,
            List<AppointmentResponse> pendingAppts,
            List<DoctorProfileResponse> allActiveDoctors,
            List<ChatMessageRequest.ChatHistoryItem> history) {

        String lowerMsg = userMsg.toLowerCase();

        boolean asksAboutAppts = lowerMsg.contains("appointment") || lowerMsg.contains("pending")
                || lowerMsg.contains("remind") || lowerMsg.contains("schedule") || lowerMsg.contains("status")
                || lowerMsg.contains("booking") || lowerMsg.contains("when") || lowerMsg.contains("upcoming")
                || lowerMsg.contains("visit");

        boolean asksForDoctor = lowerMsg.contains("doctor") || lowerMsg.contains("specialist")
                || lowerMsg.contains("recommend") || lowerMsg.contains("consult") || lowerMsg.contains("who should i see")
                || lowerMsg.contains("book with") || lowerMsg.contains("find doctor");

        // 1. INTENT: Appointment inquiry only
        if (asksAboutAppts && !asksForDoctor) {
            StringBuilder sb = new StringBuilder();
            if (pendingAppts.isEmpty()) {
                sb.append("Hello ").append(patientName).append(", you currently have **no pending or upcoming appointments** scheduled.");
            } else {
                sb.append("Hello ").append(patientName).append(", you have **").append(pendingAppts.size()).append("** scheduled visit(s):\n\n");
                for (AppointmentResponse a : pendingAppts) {
                    sb.append("• **Dr. ").append(a.getDoctorName() != null ? a.getDoctorName() : "Doctor")
                      .append("** (").append(a.getDoctorSpecialization() != null ? a.getDoctorSpecialization() : "Consultant")
                      .append(") on ").append(a.getAppointmentDate() != null ? a.getAppointmentDate() : "Date")
                      .append(" at ").append(a.getStartTime() != null ? a.getStartTime() : "Time")
                      .append(" — Status: **").append(a.getStatus()).append("**\n");
                }
            }
            List<String> chips = List.of("Describe symptoms", "Find doctors", "Home visit doctors");
            return ChatbotResponse.builder()
                    .reply(sb.toString())
                    .pendingAppointments(pendingAppts)
                    .quickSuggestions(chips)
                    .suggestionChips(chips)
                    .build();
        }

        // 2. INTENT: Doctor recommendation (check message OR recent conversation history)
        if (asksForDoctor) {
            String combinedText = lowerMsg;
            if (history != null && !history.isEmpty()) {
                // Combine recent user messages from history to know what symptom was discussed
                StringBuilder histSb = new StringBuilder();
                for (ChatMessageRequest.ChatHistoryItem item : history) {
                    if ("user".equalsIgnoreCase(item.getRole()) && item.getContent() != null) {
                        histSb.append(" ").append(item.getContent().toLowerCase());
                    }
                }
                combinedText = histSb.toString() + " " + lowerMsg;
            }

            ClinicalAssessment assessment = analyzeSymptomsFallback(combinedText);
            List<DoctorProfileResponse> recommendedDoctors = findBestDoctorsForSpecialty(allActiveDoctors, assessment.specialty);

            StringBuilder sb = new StringBuilder();
            sb.append("Based on the symptoms discussed, I recommend consulting a **").append(assessment.specialty).append("** specialist. ")
              .append(assessment.clinicalRationale).append("\n\n")
              .append("Here are verified ").append(assessment.specialty).append(" doctors available on MyDoctor:");

            List<String> chips = List.of("Check my appointments", "Doctors offering home visits", "Clear chat");
            return ChatbotResponse.builder()
                    .reply(sb.toString())
                    .recommendedSpecialty(assessment.specialty)
                    .recommendedDoctors(recommendedDoctors)
                    .quickSuggestions(chips)
                    .suggestionChips(chips)
                    .build();
        }

        // 3. INTENT: Symptom diagnosis / clinical inquiry
        ClinicalAssessment assessment = analyzeSymptomsFallback(lowerMsg);
        if (assessment.hasSpecificSymptoms) {
            StringBuilder sb = new StringBuilder();
            if (assessment.isEmergency) {
                sb.append("**URGENT MEDICAL NOTICE**: The symptoms you described could indicate a critical condition. ")
                  .append("Please seek immediate emergency medical care or visit the nearest ER without delay.\n\n");
            }
            sb.append("Based on your symptoms (").append(assessment.detectedSymptoms).append("), here is a preliminary clinical assessment:\n\n")
              .append("• **Possible Conditions / Causes**: ").append(String.join(", ", assessment.predictedConditions)).append("\n")
              .append("• **Recommended Specialty**: **").append(assessment.specialty).append("**\n\n")
              .append(assessment.clinicalRationale).append("\n\n")
              .append("If you would like to book a consultation, simply click **\"Recommend a doctor\"** below to see verified practitioners!");

            List<String> chips = List.of(
                    "Recommend a " + assessment.specialty + " Doctor",
                    "Check my pending appointments",
                    "Doctors offering home visits"
            );

            List<DoctorProfileResponse> docList = assessment.isEmergency
                    ? findBestDoctorsForSpecialty(allActiveDoctors, assessment.specialty)
                    : Collections.emptyList();

            return ChatbotResponse.builder()
                    .reply(sb.toString())
                    .recommendedSpecialty(assessment.specialty)
                    .symptomsIdentified(assessment.detectedSymptoms)
                    .identifiedSymptoms(List.of(assessment.detectedSymptoms.split("[,;•]")))
                    .predictedConditions(assessment.predictedConditions)
                    .recommendedDoctors(docList)
                    .quickSuggestions(chips)
                    .suggestionChips(chips)
                    .isEmergency(assessment.isEmergency)
                    .emergencyAlert(assessment.isEmergency)
                    .build();
        }

        // 4. INTENT: General Greeting / Query
        String greeting = "Hello " + patientName + "! I'm your MyDoctor AI Health Assistant.\n\n" +
                "How can I help you today? You can:\n" +
                "1. **Describe your symptoms** to get an AI disease and specialty assessment.\n" +
                "2. **Ask for doctor recommendations** to view verified specialists in your area.\n" +
                "3. **Ask about your appointments** to check pending or upcoming visits.";

        List<String> chips = List.of(
                "Check my pending appointments",
                "Recommend doctor for chest tightness",
                "Recommend doctor for skin rash",
                "Recommend doctor for migraine"
        );

        return ChatbotResponse.builder()
                .reply(greeting)
                .quickSuggestions(chips)
                .suggestionChips(chips)
                .build();
    }

    private ClinicalAssessment analyzeSymptomsFallback(String text) {
        if (text.contains("chest") || text.contains("heart") || text.contains("palpitation") || text.contains("shortness of breath") || text.contains("blood pressure")) {
            boolean emergency = text.contains("severe chest") || text.contains("crushing") || text.contains("radiating");
            return new ClinicalAssessment(
                    "Cardiology",
                    "Cardiovascular indicators (chest pressure, palpitations, breathlessness)",
                    List.of("Angina Pectoris", "Coronary Artery Disease", "Cardiac Arrhythmia", "Costochondritis"),
                    "A Cardiologist specializes in heart rhythm, arterial circulation, and cardiac function.",
                    emergency,
                    true
            );
        }

        if (text.contains("skin") || text.contains("rash") || text.contains("itch") || text.contains("acne") || text.contains("pimple") || text.contains("eczema") || text.contains("allergy") || text.contains("hair fall")) {
            return new ClinicalAssessment(
                    "Dermatology",
                    "Dermatological symptoms (skin rash, itching, irritation, acne)",
                    List.of("Contact Dermatitis", "Atopic Eczema", "Allergic Urticaria (Hives)", "Acne Vulgaris"),
                    "A Dermatologist evaluates your skin barrier, prescribes targeted therapy, and manages allergic dermatitis.",
                    false,
                    true
            );
        }

        if (text.contains("headache") || text.contains("migraine") || text.contains("dizzy") || text.contains("dizziness") || text.contains("seizure") || text.contains("numb") || text.contains("nerve")) {
            return new ClinicalAssessment(
                    "Neurology",
                    "Neurological indicators (headache, migraine, dizziness, nerve sensations)",
                    List.of("Migraine with/without Aura", "Tension Headache", "Benign Paroxysmal Positional Vertigo", "Cervicogenic Headache"),
                    "A Neurologist specializes in nervous system pathways, cranial nerve disorders, and migraine etiology.",
                    text.contains("sudden numbness") || text.contains("speech"),
                    true
            );
        }

        if (text.contains("bone") || text.contains("joint") || text.contains("knee") || text.contains("fracture") || text.contains("back pain") || text.contains("spine") || text.contains("shoulder") || text.contains("sprain") || text.contains("arthritis")) {
            return new ClinicalAssessment(
                    "Orthopedics",
                    "Musculoskeletal concerns (joint pain, bone stiffness, back pain)",
                    List.of("Osteoarthritis", "Lumbar Spondylosis", "Ligament Sprain / Tendinitis", "Cervical Spondylosis"),
                    "An Orthopedic specialist assesses joints, cartilage, and bone structural integrity to restore pain-free movement.",
                    false,
                    true
            );
        }

        if (text.contains("stomach") || text.contains("belly") || text.contains("acid") || text.contains("gastric") || text.contains("vomit") || text.contains("diarrhea") || text.contains("nausea") || text.contains("bloat") || text.contains("digestion")) {
            return new ClinicalAssessment(
                    "Gastroenterology",
                    "Digestive symptoms (stomach pain, acidity, nausea, indigestion)",
                    List.of("Gastroesophageal Reflux Disease (GERD)", "Acute Gastritis", "Irritable Bowel Syndrome (IBS)", "Gastroenteritis"),
                    "A Gastroenterologist investigates the gastrointestinal tract, acid secretion, and intestinal motility.",
                    text.contains("vomiting blood"),
                    true
            );
        }

        if (text.contains("tooth") || text.contains("teeth") || text.contains("gum") || text.contains("cavity") || text.contains("toothache") || text.contains("jaw")) {
            return new ClinicalAssessment(
                    "Dentistry",
                    "Oral health symptoms (toothache, gum swelling, cavity pain)",
                    List.of("Dental Caries (Cavity)", "Gingivitis / Periodontitis", "Pulpitis", "Impacted Wisdom Tooth"),
                    "A Dental Surgeon provides restorative oral care, tooth pain relief, and dental hygiene procedures.",
                    false,
                    true
            );
        }

        if (text.contains("eye") || text.contains("vision") || text.contains("blur") || text.contains("glasses") || text.contains("optical")) {
            return new ClinicalAssessment(
                    "Ophthalmology",
                    "Ocular symptoms (vision issues, eye strain, irritation)",
                    List.of("Refractive Error / Eye Strain", "Conjunctivitis (Pink Eye)", "Dry Eye Syndrome", "Blepharitis"),
                    "An Ophthalmologist provides comprehensive visual acuity evaluation, corneal exams, and ocular therapy.",
                    false,
                    true
            );
        }

        if (text.contains("child") || text.contains("baby") || text.contains("infant") || text.contains("toddler") || text.contains("pediatric")) {
            return new ClinicalAssessment(
                    "Pediatrics",
                    "Childhood health indicators (infant/child wellness, pediatric symptoms)",
                    List.of("Pediatric Viral Infection", "Acute Tonsillitis / Pharyngitis", "Bronchiolitis", "Seasonal Flu"),
                    "A Pediatrician is specialized in developmental milestones, infant immunology, and pediatric medicine.",
                    false,
                    true
            );
        }

        if (text.contains("fever") || text.contains("cold") || text.contains("cough") || text.contains("flu") || text.contains("weakness") || text.contains("body ache") || text.contains("throat")) {
            return new ClinicalAssessment(
                    "General Medicine",
                    "General infectious symptoms (fever, cold, body aches, malaise)",
                    List.of("Acute Viral Syndrome", "Upper Respiratory Tract Infection (URTI)", "Influenza", "Pharyngitis"),
                    "A General Physician provides primary diagnosis, laboratory tests, and targeted therapeutic care.",
                    false,
                    true
            );
        }

        return new ClinicalAssessment(
                "General Medicine",
                "General health inquiry",
                Collections.emptyList(),
                "A General Physician can conduct an initial primary triage and refer to specialized care if required.",
                false,
                false
        );
    }

    private List<DoctorProfileResponse> findBestDoctorsForSpecialty(List<DoctorProfileResponse> allDoctors, String specialty) {
        String target = specialty != null ? specialty.toLowerCase() : "general";

        return allDoctors.stream()
                .filter(d -> {
                    if (d.getSpecialization() == null) return false;
                    String s = d.getSpecialization().toLowerCase();
                    return s.contains(target) || target.contains(s) || s.contains("general");
                })
                .sorted((a, b) -> Double.compare(
                        b.getExperienceYears() != null ? b.getExperienceYears() : 0.0,
                        a.getExperienceYears() != null ? a.getExperienceYears() : 0.0))
                .limit(3)
                .collect(Collectors.toList());
    }

    private List<String> buildContextualSuggestions(String intent, String specialty, int pendingCount) {
        List<String> suggestions = new ArrayList<>();
        if ("APPOINTMENT_INQUIRY".equalsIgnoreCase(intent)) {
            suggestions.add("Describe my symptoms");
            suggestions.add("Find verified doctors");
            suggestions.add("Doctors offering home visits");
            return suggestions;
        }

        if ("SYMPTOM_DIAGNOSIS".equalsIgnoreCase(intent)) {
            if (specialty != null && !specialty.isBlank()) {
                suggestions.add("Recommend a " + specialty + " doctor");
            } else {
                suggestions.add("Recommend a specialist");
            }
            if (pendingCount > 0) {
                suggestions.add("Check my pending appointments");
            }
            suggestions.add("Doctors offering home visits");
            return suggestions;
        }

        if ("DOCTOR_RECOMMENDATION".equalsIgnoreCase(intent)) {
            if (pendingCount > 0) {
                suggestions.add("Check my pending appointments");
            }
            suggestions.add("Doctors offering home visits");
            suggestions.add("Clear chat");
            return suggestions;
        }

        // Default General Chat
        if (pendingCount > 0) {
            suggestions.add("Check my pending appointments");
        }
        suggestions.add("Chest pain and breathlessness");
        suggestions.add("Itchy skin rash");
        suggestions.add("Knee joint pain");
        return suggestions;
    }

    // ── Internal Helper Classes ────────────────────────────────────────────────

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class AiTriageResult {
        private String intent;
        private List<String> identifiedSymptoms;
        private List<String> predictedConditions;
        private String recommendedSpecialty;
        private Boolean isEmergency;
        private List<Long> recommendedDoctorIds;
        private Boolean includeAppointments;
        private List<String> suggestionChips;
        private String reply;
    }

    private static class ClinicalAssessment {
        final String specialty;
        final String detectedSymptoms;
        final List<String> predictedConditions;
        final String clinicalRationale;
        final boolean isEmergency;
        final boolean hasSpecificSymptoms;

        ClinicalAssessment(String specialty, String detectedSymptoms, List<String> predictedConditions,
                           String clinicalRationale, boolean isEmergency, boolean hasSpecificSymptoms) {
            this.specialty = specialty;
            this.detectedSymptoms = detectedSymptoms;
            this.predictedConditions = predictedConditions;
            this.clinicalRationale = clinicalRationale;
            this.isEmergency = isEmergency;
            this.hasSpecificSymptoms = hasSpecificSymptoms;
        }
    }
}
