const fs = require('node:fs/promises');
const path = require('node:path');
const { initialize, withConnection, query } = require('../backend/config/db');

const profile = process.env.OCI_AI_PROFILE_NAME || 'PG_GENAI_PROFILE';
const credential = process.env.OCI_GENAI_CREDENTIAL_NAME;
const embeddingModel = process.env.OCI_GENAI_EMBEDDING_MODEL;
const model = process.env.OCI_GENAI_MODEL || 'cohere.command-a-03-2025';

const entries = [
  ['TOOL', 'AIEL_FOUNDATION_REQUIREMENTS', 'user_ai_agent_tools', 'tool_name',
    { function: 'get_foundation_requirements', instruction: 'Return the approved sourcing requirements for the supplied design (P_DESIGN). Cite part and test plan identifiers.' }],
  ['AGENT', 'AIEL_FOUNDATION_ENGINEER', 'user_ai_agents', 'agent_name',
    { profile_name: profile, enable_human_tool: false, role: 'Explain Design B sourcing requirements and distinguish them from completed tests and release.' }],
  ['TASK', 'AIEL_FOUNDATION_REQUIREMENTS_TASK', 'user_ai_agent_tasks', 'task_name',
    { enable_human_tool: false, instruction: 'Call AIEL_FOUNDATION_REQUIREMENTS with P_DESIGN B. Cite the revised bracket and both checks. Do not claim completed tests or release. Question: {query}', tools: ['AIEL_FOUNDATION_REQUIREMENTS'] }],
  ['TEAM', 'AIEL_FOUNDATION_TEAM', 'user_ai_agent_teams', 'team_name',
    { agents: [{ name: 'AIEL_FOUNDATION_ENGINEER', task: 'AIEL_FOUNDATION_REQUIREMENTS_TASK' }], process: 'sequential' }],
  ['TOOL', 'ASTERION_ORDER_EVIDENCE', 'user_ai_agent_tools', 'tool_name',
    { function: 'get_kit_order_evidence', instruction: 'Use P_ORDER_ID to return the documented order scenario and outstanding release gates.' }],
  ['TOOL', 'ASTERION_THERMAL_EVIDENCE', 'user_ai_agent_tools', 'tool_name',
    { function: 'get_race_thermal_evidence', instruction: 'Run once to get measured overheating evidence.' }],
  ['TOOL', 'ASTERION_KIT_READINESS', 'user_ai_agent_tools', 'tool_name',
    { function: 'get_cooling_readiness', instruction: 'Run once to get current cooling kit readiness.' }],
  ['AGENT', 'ASTERION_THERMAL_ENGINEER', 'user_ai_agents', 'agent_name',
    { profile_name: profile, enable_human_tool: false, role: 'Report measured thermal evidence and cite supplied records.' }],
  ['AGENT', 'ASTERION_READINESS_PLANNER', 'user_ai_agents', 'agent_name',
    { profile_name: profile, enable_human_tool: false, role: 'Summarize kit gates and recommend a next review. Keep pending checks visible. Use only tool evidence.' }],
  ['TASK', 'ASTERION_THERMAL_TASK', 'user_ai_agent_tasks', 'task_name',
    { enable_human_tool: false, instruction: 'Call ASTERION_THERMAL_EVIDENCE once. Return the evidence to the next task. User question: {query}', tools: ['ASTERION_THERMAL_EVIDENCE'] }],
  ['TASK', 'ASTERION_READINESS_TASK', 'user_ai_agent_tasks', 'task_name',
    { enable_human_tool: false, input: 'ASTERION_THERMAL_TASK', instruction: 'Combine the upstream evidence with one call to ASTERION_KIT_READINESS. Cite evidence IDs. Report the pending checks and answer the question with those facts.', tools: ['ASTERION_KIT_READINESS'] }],
  ['AGENT', 'ASTERION_ORDER_ASSISTANT', 'user_ai_agents', 'agent_name',
    { profile_name: profile, enable_human_tool: false, role: 'Investigate one kit order using the assigned evidence tool. Distinguish the planned arrival, latest supplier projection and approved release. Cite the order and change IDs.' }],
  ['TASK', 'ASTERION_ORDER_ASSIST_TASK', 'user_ai_agent_tasks', 'task_name',
    { enable_human_tool: false, instruction: 'Read the selected order ID from the application prompt. Call ASTERION_ORDER_EVIDENCE exactly once with that ID. Answer using the tool result. The question is: {query}', tools: ['ASTERION_ORDER_EVIDENCE'] }],
  ['TEAM', 'ASTERION_ORDER_ASSIST_TEAM', 'user_ai_agent_teams', 'team_name',
    { agents: [{ name: 'ASTERION_ORDER_ASSISTANT', task: 'ASTERION_ORDER_ASSIST_TASK' }], process: 'sequential' }],
  ['TEAM', 'ASTERION_COOLING_TEAM', 'user_ai_agent_teams', 'team_name',
    { agents: [{ name: 'ASTERION_THERMAL_ENGINEER', task: 'ASTERION_THERMAL_TASK' },
      { name: 'ASTERION_READINESS_PLANNER', task: 'ASTERION_READINESS_TASK' }], process: 'sequential' }],
];

async function main() {
  const pool = await initialize();
  try {
    await withConnection(async db => {
      const rows = await query(db, 'SELECT profile_name FROM user_cloud_ai_profiles WHERE profile_name = :profile', { profile });
      const names = ['GOLD_TELEMETRY', 'GOLD_KIT_ORDER', 'GOLD_SUPPLIER_READINESS', 'THERMAL_NOTICE', 'COOLING_KIT',
        'SIMULATION_RUN', 'GOLD_COOLING_WATCH', 'ENGINEERING_DOCUMENT_CHUNK', 'TEST_SESSION', 'KIT_INSPECTION',
        'STAFFING_ASSIGNMENT', 'APPROVAL_EVENT', 'AIEL_SIMS'];
      const [{ schema_name }] = await query(db, "SELECT SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA') AS schema_name FROM dual");
      const object_list = names.map(name => ({ owner: schema_name, name }));
      if (!rows.length) {
        if (!credential) throw new Error('Supply a provisioned OCI_GENAI_CREDENTIAL_NAME to create the Select AI profile.');
        const privateKey = process.env.OCI_PRIVATE_KEY?.replace(/\\n/g, '\n');
        if (privateKey) {
          const credentials = await query(db, 'SELECT credential_name FROM user_credentials WHERE credential_name = :credential',
            { credential: credential.toUpperCase() });
          if (!credentials.length) {
            await db.execute(`BEGIN DBMS_CLOUD.CREATE_CREDENTIAL(
              credential_name => :credential, user_ocid => :user_ocid, tenancy_ocid => :tenancy_ocid,
              private_key => :private_key, fingerprint => :fingerprint); END;`, {
              credential,
              user_ocid: process.env.OCI_USER_OCID,
              tenancy_ocid: process.env.OCI_TENANCY_OCID,
              private_key: privateKey,
              fingerprint: process.env.OCI_FINGERPRINT,
            });
          }
        }
        const attributes = { provider: 'oci', credential_name: credential, model,
          object_list, comments: 'true', enforce_object_list: 'true' };
        if (embeddingModel) attributes.embedding_model = embeddingModel;
        if (privateKey) {
          attributes.region = process.env.AI_ENDPOINT_REGION;
          attributes.oci_compartment_id = process.env.OCI_COMPARTMENT_ID;
          attributes.oci_apiformat = 'COHERE';
        }
        await db.execute('BEGIN DBMS_CLOUD_AI.CREATE_PROFILE(profile_name => :profile, attributes => :attributes); END;',
          { profile, attributes: JSON.stringify(attributes) });
      } else {
        await db.execute('BEGIN DBMS_CLOUD_AI.SET_ATTRIBUTES(profile_name => :profile, attributes => :attributes); END;',
          { profile, attributes: JSON.stringify({ object_list, comments: 'true', enforce_object_list: 'true',
            ...(embeddingModel ? { embedding_model: embeddingModel } : {}) }) });
      }
      const studioProfile = 'DATASTUDIO_PROFILE';
      if (!(await query(db, 'SELECT profile_name FROM user_cloud_ai_profiles WHERE profile_name = :profile',
        { profile: studioProfile })).length) {
        const attributes = { provider: 'oci', credential_name: credential, model,
          object_list: [{ owner: schema_name }], comments: true, temperature: 0 };
        if (embeddingModel) attributes.embedding_model = embeddingModel;
        if (process.env.AI_ENDPOINT_REGION) {
          attributes.region = process.env.AI_ENDPOINT_REGION;
          attributes.oci_compartment_id = process.env.OCI_COMPARTMENT_ID;
          attributes.oci_apiformat = 'COHERE';
        }
        await db.execute('BEGIN DBMS_CLOUD_AI.CREATE_PROFILE(:profile, :attributes); END;',
          { profile: studioProfile, attributes: JSON.stringify(attributes) });
      }
      await db.execute('BEGIN DBMS_CLOUD_AI.ENABLE_PROFILE(:profile); END;', { profile: studioProfile });
      const source = await fs.readFile(path.join(__dirname, '../db/schema/06_agent_tools.sql'), 'utf8');
      for (const sql of source.split(/^\s*\/\s*$/m).map(text => text.trim()).filter(Boolean)) await db.execute(sql);
      for (const [type, name, view, key, attributes] of entries) {
        const existing = await query(db, `SELECT 1 FROM ${view} WHERE ${key} = :name`, { name });
        if (existing.length) continue;
        await db.execute(`BEGIN DBMS_CLOUD_AI_AGENT.CREATE_${type}(:name, :attributes, :description); END;`,
          { name, attributes: JSON.stringify(attributes), description: 'Asterion Racing ' + type.toLowerCase() });
      }
      console.log('Asterion Select AI profile and cooling operations team configured.');
    });
  } finally {
    await pool.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
