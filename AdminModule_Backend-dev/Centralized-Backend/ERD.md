```mermaid
erDiagram

        AccessLevel {
            RESTRICTED RESTRICTED
NORMAL NORMAL
ELEVATED ELEVATED
ADMIN ADMIN
SUPER_ADMIN SUPER_ADMIN
AE AE
        }
    


        BillDeliveryMode {
            EMAIL EMAIL
SMS SMS
WHATSAPP WHATSAPP
PHYSICAL PHYSICAL
        }
    


        BillStatus {
            GENERATED GENERATED
VERIFIED VERIFIED
APPROVED APPROVED
DISPUTED DISPUTED
CANCELLED CANCELLED
OUTSTANDING OUTSTANDING
OVERDUE OVERDUE
        }
    


        BillingCycle {
            MONTHLY MONTHLY
BIMONTHLY BIMONTHLY
QUARTERLY QUARTERLY
        }
    


        ConnectionType {
            RESIDENTIAL RESIDENTIAL
COMMERCIAL COMMERCIAL
INDUSTRIAL INDUSTRIAL
AGRICULTURAL AGRICULTURAL
HT_11KV HT_11KV
HT_33KV HT_33KV
HT_66KV HT_66KV
        }
    


        ConsumerCategory {
            DOMESTIC DOMESTIC
SMALL_COMMERCIAL SMALL_COMMERCIAL
LARGE_COMMERCIAL LARGE_COMMERCIAL
INDUSTRIAL INDUSTRIAL
AGRICULTURAL AGRICULTURAL
GOVERNMENT GOVERNMENT
COMMERCIAL COMMERCIAL
        }
    


        CoolingType {
            ONAN ONAN
ONAF ONAF
OFAF OFAF
ODAF ODAF
        }
    


        DTRReadingType {
            REGULAR REGULAR
SPECIAL SPECIAL
ALARM ALARM
FAULT FAULT
        }
    


        DTRStatus {
            ACTIVE ACTIVE
INACTIVE INACTIVE
MAINTENANCE MAINTENANCE
FAULTY FAULTY
OVERLOADED OVERLOADED
DECOMMISSIONED DECOMMISSIONED
        }
    


        DTRType {
            DISTRIBUTION DISTRIBUTION
POWER POWER
AUTO AUTO
SPECIAL_PURPOSE SPECIAL_PURPOSE
        }
    


        FaultSeverity {
            LOW LOW
MEDIUM MEDIUM
HIGH HIGH
CRITICAL CRITICAL
        }
    


        FaultStatus {
            DETECTED DETECTED
ANALYZING ANALYZING
REPAIRING REPAIRING
RESOLVED RESOLVED
UNRESOLVED UNRESOLVED
        }
    


        FaultType {
            OVERLOAD OVERLOAD
SHORT_CIRCUIT SHORT_CIRCUIT
EARTH_FAULT EARTH_FAULT
OIL_LEAK OIL_LEAK
HIGH_TEMPERATURE HIGH_TEMPERATURE
LOW_OIL LOW_OIL
BUSHING_FAILURE BUSHING_FAILURE
WINDING_FAILURE WINDING_FAILURE
OTHER OTHER
        }
    


        IdType {
            PASSPORT PASSPORT
DRIVING_LICENSE DRIVING_LICENSE
NATIONAL_ID NATIONAL_ID
VOTER_ID VOTER_ID
TAX_ID TAX_ID
        }
    


        MaintenanceStatus {
            SCHEDULED SCHEDULED
IN_PROGRESS IN_PROGRESS
COMPLETED COMPLETED
CANCELLED CANCELLED
DEFERRED DEFERRED
        }
    


        MaintenanceType {
            ROUTINE ROUTINE
PREVENTIVE PREVENTIVE
CORRECTIVE CORRECTIVE
EMERGENCY EMERGENCY
OIL_TEST OIL_TEST
INSPECTION INSPECTION
        }
    


        MeterStatus {
            ACTIVE ACTIVE
INACTIVE INACTIVE
FAULTY FAULTY
DISCONNECTED DISCONNECTED
        }
    


        MeterType {
            PREPAID PREPAID
POSTPAID POSTPAID
        }
    


        NotificationChannel {
            SMS SMS
EMAIL EMAIL
PUSH PUSH
WHATSAPP WHATSAPP
        }
    


        NotificationPriority {
            LOW LOW
MEDIUM MEDIUM
HIGH HIGH
URGENT URGENT
        }
    


        NotificationStatus {
            PENDING PENDING
SENT SENT
DELIVERED DELIVERED
FAILED FAILED
        }
    


        NotificationType {
            BILL_GENERATED BILL_GENERATED
PAYMENT_DUE PAYMENT_DUE
PAYMENT_RECEIVED PAYMENT_RECEIVED
LOW_BALANCE LOW_BALANCE
METER_DISCONNECTED METER_DISCONNECTED
        }
    


        OilType {
            MINERAL MINERAL
SYNTHETIC SYNTHETIC
BIO_BASED BIO_BASED
SILICONE SILICONE
        }
    


        PaymentMethod {
            CASH CASH
CHEQUE CHEQUE
CARD CARD
UPI UPI
NETBANKING NETBANKING
WALLET WALLET
        }
    


        PaymentStatus {
            PENDING PENDING
SUCCESS SUCCESS
FAILED FAILED
REFUNDED REFUNDED
        }
    


        ReadingSource {
            AMR AMR
MANUAL MANUAL
MOBILE_APP MOBILE_APP
ESTIMATED ESTIMATED
        }
    


        ReadingType {
            REGULAR REGULAR
SPECIAL SPECIAL
PROVISIONAL PROVISIONAL
FINAL FINAL
        }
    


        TicketCategory {
            BILLING BILLING
METER METER
CONNECTION CONNECTION
TECHNICAL TECHNICAL
OTHER OTHER
        }
    


        TicketPriority {
            LOW LOW
MEDIUM MEDIUM
HIGH HIGH
URGENT URGENT
        }
    


        TicketStatus {
            OPEN OPEN
ASSIGNED ASSIGNED
IN_PROGRESS IN_PROGRESS
RESOLVED RESOLVED
CLOSED CLOSED
        }
    


        TicketType {
            COMPLAINT COMPLAINT
SERVICE_REQUEST SERVICE_REQUEST
INQUIRY INQUIRY
        }
    


        PaymentMode {
            UPI UPI
CREDIT_CARD CREDIT_CARD
NET_BANKING NET_BANKING
CASH CASH
        }
    


        AlertLevel {
            LOW LOW
MEDIUM MEDIUM
CRITICAL CRITICAL
        }
    


        AlertType {
            LOW_BALANCE LOW_BALANCE
RECHARGE_SUCCESS RECHARGE_SUCCESS
BLOCKED BLOCKED
THRESHOLD_REACHED THRESHOLD_REACHED
        }
    


        DocumentType {
            ID_PROOF ID_PROOF
ADDRESS_PROOF ADDRESS_PROOF
OWNERSHIP_PROOF OWNERSHIP_PROOF
NOC NOC
OTHER OTHER
        }
    


        PrepaidAlertLevel {
            INFO INFO
WARNING WARNING
CRITICAL CRITICAL
EMERGENCY EMERGENCY
        }
    


        PrepaidAlertType {
            LOW_BALANCE LOW_BALANCE
EMERGENCY_LOW EMERGENCY_LOW
CONSUMPTION_HIGH CONSUMPTION_HIGH
RECHARGE_SUCCESS RECHARGE_SUCCESS
RECHARGE_FAILED RECHARGE_FAILED
DISCONNECTION_WARNING DISCONNECTION_WARNING
DISCONNECTED DISCONNECTED
RECONNECTED RECONNECTED
        }
    


        PrepaidRechargeSource {
            ONLINE ONLINE
OFFLINE OFFLINE
MOBILE_APP MOBILE_APP
SMS SMS
USSD USSD
AGENT AGENT
        }
    


        PrepaidRechargeType {
            MANUAL MANUAL
AUTO AUTO
PROMOTIONAL PROMOTIONAL
REFUND REFUND
ADMIN ADMIN
        }
    


        PrepaidTransactionStatus {
            PENDING PENDING
COMPLETED COMPLETED
FAILED FAILED
CANCELLED CANCELLED
REVERSED REVERSED
        }
    


        PrepaidTransactionType {
            RECHARGE RECHARGE
CONSUMPTION CONSUMPTION
ADJUSTMENT ADJUSTMENT
REFUND REFUND
PENALTY PENALTY
BONUS BONUS
EXPIRY EXPIRY
TRANSFER TRANSFER
        }
    


        VerificationStatus {
            PENDING PENDING
VERIFIED VERIFIED
REJECTED REJECTED
        }
    


        TamperStatus {
            DETECTED DETECTED
CONFIRMED CONFIRMED
RESOLVED RESOLVED
FALSE_ALARM FALSE_ALARM
INVESTIGATING INVESTIGATING
        }
    


        TamperType {
            METER_BYPASS METER_BYPASS
MAGNETIC_TAMPER MAGNETIC_TAMPER
COVER_OPEN COVER_OPEN
TERMINAL_TAMPER TERMINAL_TAMPER
REVERSE_POLARITY REVERSE_POLARITY
PHASE_MISMATCH PHASE_MISMATCH
CURRENT_SHUNT CURRENT_SHUNT
VOLTAGE_SHUNT VOLTAGE_SHUNT
POWER_FAILURE POWER_FAILURE
NO_LOAD NO_LOAD
OTHER OTHER
        }
    
  "bills" {
    Int id "🗝️"
    String billNumber 
    Int billMonth 
    Int billYear 
    DateTime fromDate 
    DateTime toDate 
    DateTime dueDate 
    Float previousReading 
    Float currentReading 
    Float unitsConsumed 
    Float fixedCharge 
    Float energyCharge 
    Float powerFactorCharge "❓"
    Json otherCharges "❓"
    Float subTotal 
    Json taxes 
    Float totalAmount 
    BillStatus status 
    Boolean isPaid 
    Float paidAmount 
    DateTime createdAt 
    DateTime updatedAt 
    String paymentLink "❓"
    String orderId "❓"
    String tariffType "❓"
    Int tariffId "❓"
    }
  

  "consumer_documents" {
    Int id "🗝️"
    DocumentType type 
    String number 
    String fileUrl 
    VerificationStatus verificationStatus 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "consumers" {
    Int id "🗝️"
    String consumerNumber 
    String name 
    String email "❓"
    String primaryPhone 
    String alternatePhone "❓"
    IdType idType 
    String idNumber 
    ConnectionType connectionType 
    ConsumerCategory category 
    Float sanctionedLoad 
    DateTime connectionDate 
    BillingCycle billingCycle 
    BillDeliveryMode billDeliveryMode 
    PaymentMethod defaultPaymentMethod "❓"
    Int creditScore "❓"
    DateTime createdAt 
    DateTime updatedAt 
    String uid "❓"
    }
  

  "current_transformers" {
    Int id "🗝️"
    String serialNumber 
    String manufacturer 
    String model 
    Float ratedPrimary 
    Float ratedSecondary 
    String accuracyClass 
    Float burden 
    DateTime installationDate 
    DateTime lastTestedDate "❓"
    DateTime nextTestDue "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "departments" {
    Int id "🗝️"
    String name 
    String code 
    String description "❓"
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "dtr_faults" {
    Int id "🗝️"
    FaultType faultType 
    FaultSeverity severity 
    DateTime occuredAt 
    DateTime resolvedAt "❓"
    String description 
    String rootCause "❓"
    String resolution "❓"
    Int affectedMeters "❓"
    Int outageMinutes "❓"
    FaultStatus status 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "dtr_maintenance" {
    Int id "🗝️"
    MaintenanceType maintenanceType 
    DateTime scheduledDate 
    DateTime completedDate "❓"
    String workDone 
    String findings "❓"
    String recommendations "❓"
    Float oilDielectricTest "❓"
    Float oilAcidityTest "❓"
    Float moistureContent "❓"
    String performedBy 
    String verifiedBy "❓"
    MaintenanceStatus status 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "dtr_readings" {
    Int id "🗝️"
    DateTime readingDate 
    DTRReadingType readingType 
    Float loadKVA 
    Float loadPercentage 
    Json primaryVoltage 
    Json secondaryVoltage 
    Json primaryCurrent 
    Json secondaryCurrent 
    Float powerFactor "❓"
    Float oilTemperature "❓"
    Float windingTemperature "❓"
    Float ambientTemperature "❓"
    Float frequency "❓"
    Float voltageUnbalance "❓"
    Float currentUnbalance "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "dtrs" {
    Int id "🗝️"
    String dtrNumber 
    String serialNumber 
    String manufacturer 
    String model 
    Float capacity 
    DTRType type 
    Int phase 
    Float primaryVoltage 
    Float secondaryVoltage 
    Float frequency 
    Float impedance "❓"
    CoolingType coolingType 
    OilType oilType "❓"
    Float oilCapacity "❓"
    DateTime installationDate 
    DateTime commissionDate "❓"
    DateTime lastMaintenanceDate "❓"
    Float maxLoadLimit "❓"
    Float alarmThreshold "❓"
    Float tripThreshold "❓"
    DTRStatus status 
    Int healthIndex "❓"
    Float temperature "❓"
    Float loadPercentage "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "location_types" {
    Int id "🗝️"
    String name 
    Int level 
    String description "❓"
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "locations" {
    Int id "🗝️"
    String name 
    String code 
    Float latitude "❓"
    Float longitude "❓"
    String address "❓"
    String pincode "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "login_history" {
    Int id "🗝️"
    String status 
    String ipAddress "❓"
    Json deviceInfo "❓"
    String location "❓"
    String failureReason "❓"
    DateTime createdAt 
    }
  

  "meter_configurations" {
    Int id "🗝️"
    String ctRatio 
    Float ctRatioPrimary 
    Float ctRatioSecondary 
    String adoptedCTRatio "❓"
    String ctAccuracyClass "❓"
    Float ctBurden "❓"
    String ptRatio 
    Float ptRatioPrimary 
    Float ptRatioSecondary 
    String adoptedPTRatio "❓"
    String ptAccuracyClass "❓"
    Float ptBurden "❓"
    Float mf 
    Float vmf 
    Float cmf 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "meter_readings" {
    Int id "🗝️"
    DateTime readingDate 
    ReadingType readingType 
    ReadingSource readingSource 
    Float currentReading 
    Float previousReading 
    Float consumption "❓"
    Float kWh 
    Float kVAh "❓"
    Float kVARh "❓"
    Float powerFactor "❓"
    Float averagePF "❓"
    Float minimumPF "❓"
    Float voltageR "❓"
    Float voltageY "❓"
    Float voltageB "❓"
    Float averageVoltage "❓"
    Float currentR "❓"
    Float currentY "❓"
    Float currentB "❓"
    Float averageCurrent "❓"
    Boolean isValid 
    String validatedBy "❓"
    DateTime validatedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    Float kVA "❓"
    Float kW "❓"
    Float bphPowerFactor "❓"
    Float frequency "❓"
    Float rphPowerFactor "❓"
    Float yphPowerFactor "❓"
    Float neutralcurrent "❓"
    Float mdkva "❓"
    Float kVAR "❓"
    }
  

  "meters" {
    Int id "🗝️"
    String meterNumber 
    String serialNumber 
    String manufacturer 
    String model 
    MeterType type 
    Int phase 
    MeterStatus status 
    Boolean isInUse 
    DateTime installationDate 
    DateTime lastMaintenanceDate "❓"
    DateTime decommissionDate "❓"
    DateTime createdAt 
    DateTime updatedAt 
    Int consumerid "❓"
    String consumption_source "❓"
    }
  

  "snapshot_data" {
    BigInt id "🗝️"
    DateTime snapshot_Time 
    Decimal kWh_I "❓"
    Decimal kWh_E "❓"
    Decimal kVAh_I "❓"
    Decimal kVAh_E "❓"
    Decimal kVArh_Ld_I "❓"
    Decimal kVArh_Ld_E "❓"
    Decimal kVArh_Lg_I "❓"
    Decimal kVArh_Lg_E "❓"
    DateTime createdAt 
    DateTime updatedAt "❓"
    }
  

  "notifications" {
    BigInt id "🗝️"
    String title 
    String message 
    String type 
    Boolean is_read "❓"
    String redirect_url "❓"
    Json meta "❓"
    DateTime created_at "❓"
    DateTime read_at "❓"
    DateTime expires_at "❓"
    String uid "❓"
    }
  

  "payments" {
    Int id "🗝️"
    String transactionId 
    Float amount 
    PaymentMethod paymentMode 
    PaymentStatus paymentStatus 
    Json gatewayResponse "❓"
    String receiptNumber "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "permissions" {
    Int id "🗝️"
    String code 
    String name 
    String description "❓"
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "potential_transformers" {
    Int id "🗝️"
    String serialNumber 
    String manufacturer 
    String model 
    Float ratedPrimary 
    Float ratedSecondary 
    String accuracyClass 
    Float burden 
    DateTime installationDate 
    DateTime lastTestedDate "❓"
    DateTime nextTestDue "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "role_permissions" {
    Int id "🗝️"
    Boolean isGranted 
    Json restrictions "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "roles" {
    Int id "🗝️"
    String name 
    String description "❓"
    Int level 
    Boolean isSystem 
    Boolean isActive 
    AccessLevel accessLevel 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "tickets" {
    Int id "🗝️"
    String ticketNumber 
    Int dtrId "❓"
    TicketType type 
    TicketCategory category 
    TicketPriority priority 
    TicketStatus status 
    String subject 
    String description 
    String resolution "❓"
    DateTime createdAt 
    DateTime updatedAt 
    Json attachments "❓"
    }
  

  "user_activity_logs" {
    Int id "🗝️"
    String action 
    Json details "❓"
    String ipAddress "❓"
    DateTime createdAt 
    }
  

  "user_permissions" {
    Int id "🗝️"
    Boolean isGranted 
    String reason "❓"
    DateTime validFrom 
    DateTime validUntil "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "user_sessions" {
    Int id "🗝️"
    String sessionToken 
    Json deviceInfo "❓"
    String ipAddress "❓"
    String location "❓"
    Boolean isActive 
    DateTime lastActivityAt 
    DateTime expiresAt 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "refresh_tokens" {
    Int id "🗝️"
    String token 
    DateTime expiresAt 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "users" {
    Int id "🗝️"
    String username 
    String email 
    String password 
    String firstName 
    String lastName 
    String phone "❓"
    String profileImage "❓"
    Boolean isActive 
    Boolean isLocked 
    DateTime lastLoginAt "❓"
    DateTime passwordChangedAt "❓"
    Int failedLoginAttempts 
    DateTime lockoutUntil "❓"
    AccessLevel accessLevel 
    DateTime createdAt 
    DateTime updatedAt 
    Int createdBy "❓"
    Int updatedBy "❓"
    }
  

  "raw_xml_import" {
    Int id "🗝️"
    String doc 
    DateTime imported_at "❓"
    }
  

  "prepaid_accounts" {
    Int id "🗝️"
    String accountNumber 
    Float currentBalance 
    Float totalRecharged 
    Float totalConsumed 
    Boolean isActive 
    Boolean isBlocked 
    String blockReason "❓"
    DateTime blockedAt "❓"
    Int blockedBy "❓"
    Float lowBalanceThreshold 
    Float emergencyThreshold 
    Boolean autoRechargeEnabled 
    Float autoRechargeAmount "❓"
    Float autoRechargeThreshold "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "prepaid_alerts" {
    Int id "🗝️"
    PrepaidAlertType alertType 
    PrepaidAlertLevel alertLevel 
    String message 
    Boolean isRead 
    DateTime readAt "❓"
    Float balanceAtAlert "❓"
    Float consumptionAtAlert "❓"
    Float thresholdValue "❓"
    DateTime createdAt 
    }
  

  "prepaid_recharges" {
    Int id "🗝️"
    String rechargeId 
    Float amount 
    PaymentMethod paymentMethod 
    PaymentStatus paymentStatus 
    String gatewayName "❓"
    String gatewayTransactionId "❓"
    Json gatewayResponse "❓"
    PrepaidRechargeType rechargeType 
    PrepaidRechargeSource rechargeSource 
    Boolean isPromotional 
    String promotionalCode "❓"
    Float discountAmount 
    Float bonusAmount 
    String receiptNumber "❓"
    String receiptUrl "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "prepaid_transactions" {
    Int id "🗝️"
    String transactionId 
    PrepaidTransactionType transactionType 
    Float amount 
    Float balanceBefore 
    Float balanceAfter 
    Float consumptionKWh "❓"
    Float ratePerUnit "❓"
    Float fixedCharges "❓"
    Json taxes "❓"
    PrepaidTransactionStatus status 
    String failureReason "❓"
    String description "❓"
    Json metadata "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "tamper_code_desc" {
    Int id "🗝️"
    Int tamperCode 
    String tamperDesc 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "tamper_events" {
    Int id "🗝️"
    DateTime tamperDatetime 
    Float avgCurrent "❓"
    Float avgVoltage "❓"
    Float avgPowerFactor "❓"
    Float frequency "❓"
    Float kwh "❓"
    Float kwhExport "❓"
    Float kwhImport "❓"
    Float kwhNet "❓"
    Float kwhTotal "❓"
    Float kwExport "❓"
    Float kwImport "❓"
    Float kvaExport "❓"
    Float kvaImport "❓"
    Float voltageR "❓"
    Float voltageY "❓"
    Float voltageB "❓"
    Float currentR "❓"
    Float currentY "❓"
    Float currentB "❓"
    Float powerFactorR "❓"
    Float powerFactorY "❓"
    Float powerFactorB "❓"
    Int tamperCount "❓"
    Float param1 "❓"
    Float param2 "❓"
    Float param3 "❓"
    Float param4 "❓"
    Float param5 "❓"
    Boolean isProcessed 
    DateTime createdAt 
    DateTime updatedAt 
    Int tamperStatus 
    }
  

  "tariff" {
    Int id "🗝️"
    Int client_id 
    String tariff_name 
    String type 
    String device 
    Int min_demand "❓"
    Float min_demand_unit_rate "❓"
    Float min_demand_excess_unit_rate "❓"
    Float base_unit_rate 
    Float elec_duty_unit_rate "❓"
    Float ims "❓"
    Float gst "❓"
    DateTime valid_from 
    DateTime valid_to "❓"
    DateTime created_at 
    DateTime updated_at 
    Decimal normal_demand_rate "❓"
    Decimal penalty_demand_rate "❓"
    ConnectionType connectionType "❓"
    ConsumerCategory category "❓"
    }
  

  "tariff_slabs" {
    Int id "🗝️"
    Int slab_order 
    Int unit_limit 
    Float unit_rate 
    DateTime created_at 
    DateTime updated_at 
    }
  

  "billing_data" {
    Int id "🗝️"
    String meter_id 
    DateTime bill_date 
    Decimal import_kvah_total "❓"
    Decimal export_kvah_total "❓"
    Decimal import_kwh_total "❓"
    Decimal export_kwh_total "❓"
    Decimal recorded_md_kva_import "❓"
    DateTime recorded_md_kva_import_time "❓"
    Decimal recorded_md_kva_export "❓"
    DateTime recorded_md_kva_export_time "❓"
    DateTime created_at "❓"
    DateTime updated_at "❓"
    String d3_element_type "❓"
    }
  

  "comm_count" {
    Int id "🗝️"
    DateTime reading_date 
    Int meterids 
    }
  

  "ls_data" {
    BigInt id "🗝️"
    DateTime survey_date 
    Int interval_number 
    Int interval_period "❓"
    DateTime interval_date_time "❓"
    Float voltage_r "❓"
    Float voltage_y "❓"
    Float voltage_b "❓"
    Float current_r "❓"
    Float current_y "❓"
    Float current_b "❓"
    Float kw_import "❓"
    Float kw_export "❓"
    Float kvar_q1 "❓"
    Float kvar_q2 "❓"
    Float kvar_q3 "❓"
    Float kva_import "❓"
    Float kva_export "❓"
    Float power_factor "❓"
    String data_source "❓"
    Boolean is_valid "❓"
    DateTime created_at "❓"
    DateTime updated_at "❓"
    }
  

  "escalation_notifications" {
    Int id "🗝️"
    String type 
    Int level 
    String message 
    String status "❓"
    DateTime createdat "❓"
    DateTime scheduledfor 
    DateTime sentat "❓"
    DateTime resolvedat "❓"
    String dtrnumber "❓"
    String meternumber "❓"
    String abnormalitytype "❓"
    }
  

  "ht_fuse_incidents" {
    Int id "🗝️"
    Int meter_id 
    String dtr_number "❓"
    String meter_number "❓"
    DateTime incident_start_time 
    DateTime incident_end_time "❓"
    Decimal voltage_r "❓"
    Decimal voltage_y "❓"
    Decimal voltage_b "❓"
    String status 
    Boolean notification_sent 
    DateTime created_at 
    DateTime updated_at 
    }
  

  "occupancy_orders" {
    Int id "🗝️"
    String order_id 
    Int consumer_id 
    String meter_number 
    String consumer_name 
    Decimal amount "❓"
    String payment_id "❓"
    String status "❓"
    DateTime payment_date "❓"
    DateTime created_at "❓"
    DateTime updated_at "❓"
    }
  

  "vacated_consumers" {
    Int id "🗝️"
    Int original_consumer_id 
    String consumer_number 
    String uid "❓"
    String name 
    String email "❓"
    String phone "❓"
    String permanent_address "❓"
    String billing_address "❓"
    String meter_serial_number "❓"
    String meter_number "❓"
    Float final_reading "❓"
    DateTime final_reading_date "❓"
    Float electricity_usage "❓"
    Decimal electricity_charges "❓"
    Decimal final_payment_amount "❓"
    String payment_id "❓"
    String order_id "❓"
    DateTime payment_date "❓"
    DateTime vacation_date 
    String vacation_reason 
    DateTime created_at 
    DateTime updated_at 
    }
  
    "bills" o|--|| "BillStatus" : "enum:status"
    "bills" o|--|| "consumers" : "consumers"
    "bills" o|--|| "meters" : "meters"
    "bills" o{--}o "meter_readings" : ""
    "bills" o{--}o "payments" : ""
    "consumer_documents" o|--|| "DocumentType" : "enum:type"
    "consumer_documents" o|--|| "VerificationStatus" : "enum:verificationStatus"
    "consumer_documents" o|--|| "consumers" : "consumers"
    "consumers" o|--|| "IdType" : "enum:idType"
    "consumers" o|--|| "ConnectionType" : "enum:connectionType"
    "consumers" o|--|| "ConsumerCategory" : "enum:category"
    "consumers" o|--|| "BillingCycle" : "enum:billingCycle"
    "consumers" o|--}o "BillDeliveryMode" : "enum:billDeliveryMode"
    "consumers" o|--|o "PaymentMethod" : "enum:defaultPaymentMethod"
    "consumers" o|--|| "locations" : "locations"
    "consumers" o{--}o "prepaid_accounts" : ""
    "consumers" o{--}o "tickets" : ""
    "current_transformers" o|--|| "meters" : "meters"
    "departments" o|--|o "departments" : "parent"
    "departments" o{--}o "users" : ""
    "dtr_faults" o|--|| "FaultType" : "enum:faultType"
    "dtr_faults" o|--|| "FaultSeverity" : "enum:severity"
    "dtr_faults" o|--|| "FaultStatus" : "enum:status"
    "dtr_faults" o|--|| "dtrs" : "dtrs"
    "dtr_maintenance" o|--|| "MaintenanceType" : "enum:maintenanceType"
    "dtr_maintenance" o|--|| "MaintenanceStatus" : "enum:status"
    "dtr_maintenance" o|--|| "dtrs" : "dtrs"
    "dtr_readings" o|--|| "DTRReadingType" : "enum:readingType"
    "dtr_readings" o|--|| "dtrs" : "dtrs"
    "dtrs" o|--|| "DTRType" : "enum:type"
    "dtrs" o|--|| "CoolingType" : "enum:coolingType"
    "dtrs" o|--|o "OilType" : "enum:oilType"
    "dtrs" o|--|| "DTRStatus" : "enum:status"
    "dtrs" o|--|| "locations" : "locations"
    "dtrs" o{--}o "meters" : ""
    "location_types" o{--}o "locations" : ""
    "locations" o|--|| "location_types" : "location_types"
    "locations" o|--|o "locations" : "locations"
    "locations" o{--}o "meters" : ""
    "locations" o{--}o "users" : ""
    "login_history" o|--|| "users" : "users"
    "meter_configurations" o|--|| "meters" : "meters"
    "meter_readings" o|--|| "ReadingType" : "enum:readingType"
    "meter_readings" o|--|| "ReadingSource" : "enum:readingSource"
    "meter_readings" o|--|o "bills" : "bills"
    "meter_readings" o|--|| "meters" : "meters"
    "meter_readings" o{--}o "prepaid_transactions" : ""
    "meters" o|--|| "MeterType" : "enum:type"
    "meters" o|--|| "MeterStatus" : "enum:status"
    "meters" o{--}o "escalation_notifications" : ""
    "meters" o{--}o "ls_data" : ""
    "meters" o|--|o "dtrs" : "dtrs"
    "meters" o|--|| "locations" : "locations"
    "meters" o{--}o "potential_transformers" : ""
    "meters" o{--}o "snapshot_data" : ""
    "meters" o{--}o "tamper_events" : ""
    "snapshot_data" o|--|| "meters" : "meters"
    "notifications" o|--|o "users" : "users"
    "payments" o|--|| "PaymentMethod" : "enum:paymentMode"
    "payments" o|--|| "PaymentStatus" : "enum:paymentStatus"
    "payments" o|--|| "bills" : "bills"
    "permissions" o{--}o "role_permissions" : ""
    "permissions" o{--}o "user_permissions" : ""
    "potential_transformers" o|--|| "meters" : "meters"
    "role_permissions" o|--|| "permissions" : "permissions"
    "role_permissions" o|--|| "roles" : "roles"
    "roles" o|--|| "AccessLevel" : "enum:accessLevel"
    "roles" o{--}o "users" : ""
    "tickets" o|--|| "TicketType" : "enum:type"
    "tickets" o|--|| "TicketCategory" : "enum:category"
    "tickets" o|--|| "TicketPriority" : "enum:priority"
    "tickets" o|--|| "TicketStatus" : "enum:status"
    "tickets" o|--|o "users" : "users_tickets_assignedToIdTousers"
    "tickets" o|--|o "consumers" : "consumers"
    "tickets" o|--|| "users" : "users_tickets_raisedByIdTousers"
    "user_activity_logs" o|--|| "users" : "users"
    "user_permissions" o|--|| "permissions" : "permissions"
    "user_permissions" o|--|| "users" : "users"
    "user_sessions" o|--|| "users" : "users"
    "refresh_tokens" o|--|| "users" : "users"
    "users" o|--|| "AccessLevel" : "enum:accessLevel"
    "users" o|--|o "departments" : "departments"
    "users" o|--|o "locations" : "locations"
    "users" o|--|o "roles" : "roles"
    "prepaid_accounts" o|--|| "consumers" : "consumers"
    "prepaid_accounts" o{--}o "prepaid_alerts" : ""
    "prepaid_accounts" o{--}o "prepaid_recharges" : ""
    "prepaid_accounts" o{--}o "prepaid_transactions" : ""
    "prepaid_alerts" o|--|| "PrepaidAlertType" : "enum:alertType"
    "prepaid_alerts" o|--|| "PrepaidAlertLevel" : "enum:alertLevel"
    "prepaid_alerts" o|--|| "prepaid_accounts" : "prepaid_accounts"
    "prepaid_recharges" o|--|| "PaymentMethod" : "enum:paymentMethod"
    "prepaid_recharges" o|--|| "PaymentStatus" : "enum:paymentStatus"
    "prepaid_recharges" o|--|| "PrepaidRechargeType" : "enum:rechargeType"
    "prepaid_recharges" o|--|| "PrepaidRechargeSource" : "enum:rechargeSource"
    "prepaid_recharges" o|--|| "prepaid_accounts" : "prepaid_accounts"
    "prepaid_transactions" o|--|| "PrepaidTransactionType" : "enum:transactionType"
    "prepaid_transactions" o|--|| "PrepaidTransactionStatus" : "enum:status"
    "prepaid_transactions" o|--|| "prepaid_accounts" : "prepaid_accounts"
    "prepaid_transactions" o|--|o "meter_readings" : "meter_readings"
    "tamper_code_desc" o{--}o "tamper_events" : ""
    "tamper_events" o|--|| "meters" : "meters"
    "tamper_events" o|--|| "tamper_code_desc" : "tamper_code_desc"
    "tariff" o|--|o "ConnectionType" : "enum:connectionType"
    "tariff" o|--|o "ConsumerCategory" : "enum:category"
    "tariff" o{--}o "tariff_slabs" : ""
    "tariff_slabs" o|--|| "tariff" : "tariff"
    "ls_data" o|--|| "meters" : "meters"
    "escalation_notifications" o|--|| "meters" : "meters"
```
