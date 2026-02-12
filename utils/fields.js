const FIELD_MAP = {
  number: "Change number",
  requested_by: "Requested By",
  category: "Category",
  u_subcategory: "Subcategory",
  cmdb_ci: "Configuration item",
  risk: "Risk",
  opened_by: "Opened By",
  state: "State",
  x_kpmg3_pit_change_u_change_have_impact: "Web & Mobile Impact",
  type: "Type",
  user_input: "Change reason",
  assignment_group: "Assignment group",
  assigned_to: "Assigned to",
  x_kpmg3_pit_change_u_outage: "Outage",
  x_kpmg3_pit_change_u_navitaire_impact: "Navitaire impact",
  short_description: "Short description",
  description: "Description",
  start_date: "Planned start date",
  end_date: "Planned end date",
  implementation_plan: "Implementation plan",
  test_plan: "Test plan",
  backout_plan: "Rollback plan / Backout plan",
  risk_impact_analysis: "Risk and impact analysis during implementation",
  justification: "Justification / Business requirement",
  x_kpmg3_pit_change_u_uat_testing: "UAT testing and signoff Attachment",
  x_kpmg3_pit_change_u_uat_regression_testing: "UAT regression testing and signoff",
  x_kpmg3_pit_change_u_down_time_approval: "Business Downtime Approval",
  x_kpmg3_pit_change_u_file_db_change: "DB Attachment",
  u_q_a_sign_off: "Q/A Sign off",
  x_kpmg3_pit_change_u_middle_ware: "Middleware / OCP Change",
  x_kpmg3_pit_change_u_front_end: "Frontend Changes",
  u_db_change: "DB Head change",
  u_architecture_change: "Architecture change",
  u_dr_replicated: "DR Replicated",
  x_kpmg3_pit_change_u_infra_change: "Infra change Attachment",
  u_code_change: "Code change",
  u_change_for_existing_app_new_functionality: "Change for existing app / New functionality",
  u_does_the_application_process_pi_pii: "Does application process PI/PII?",
  u_does_the_change_have_any_new_pi_pii_elements_for_processing: "Does change have any new PI/PII element for processing?",
  u_does_the_change_have_any_new_sensitive_pi_elements_for_processing: "Does change have any new sensitive PI element for processing?",
  u_is_there_any_change_to_the_data_privacy_impact_assessment_documents: "Is there any change to data privacy impact assessment document?",
  u_is_there_any_change_to_the_record_of_processing_activities_documents: "Is there any change to the record of processing activities document?",
  u_attach_the_latest_version_of_record_of_processing_activities_and_dpia: "Attach the latest version of ROPA & DPIA",
  x_kpmg3_pit_change_implementation_plean_template: "Implementation plan attachment",
  x_kpmg3_pit_change_u_code_change: "Code Change Attachment",
  x_kpmg3_pit_change_u_q_a_sign_off: "Q/A Sign off Attachment",
  x_kpmg3_pit_change_u_architecture_change: "Architecture change Attachment",
  x_kpmg3_pit_change_u_dr_replicated: "DR Replicated Attachment",
  x_kpmg3_pit_change_application_file_template: "Application template",
  x_kpmg3_pit_change_network_template_file: "Network template",
  u_why_incident_has_happened: "Why incident has happened ?",
  u_what_creates_the_issue: "What creates the issue (Root Cause Analysis)?",
  u_what_is_the_business_impact: "What is the business impact ?",
  u_is_there_any_permanent_fix: "Is there any permanent fix?",
  u_what_was_the_issue_and_impact: "What was the issue and impact ?",
  u_infra_approval: "Infra change",
  u_uat_available: "UAT testing and signoff",
  u_unit_regression_testing: "UAT regression testing and signoff",
  u_down_time_request: "Business Downtime Approval",
};

export function toUiFieldNames(data, map = FIELD_MAP, { keepUnmapped = true } = {}) {
  if (Array.isArray(data)) {
    return data.map((item) => toUiFieldNames(item, map, { keepUnmapped }));
  }
  if (data && typeof data === "object" && data.constructor === Object) {
    const result = {};
    for (const [key, value] of Object.entries(data)) {
      const newKey = map[key] || (keepUnmapped ? key : null);
      if (newKey) {
        result[newKey] = toUiFieldNames(value, map, { keepUnmapped });
      }
    }
    return result;
  }
  return data;
}