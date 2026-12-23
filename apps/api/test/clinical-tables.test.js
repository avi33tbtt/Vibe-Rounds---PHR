const test = require('node:test');
const assert = require('node:assert/strict');
const { testDb, skip } = require('./test-db');

// copied from the EMR's test of the same name, which follows the analytics apps
const COMMON_START = 'id:integer fhir_resource_id:varchar(255)! fhir_resource_type:varchar(50)! patient_id:varchar(255)!';
const COMMON_END = 'json_content:jsonb imported_at:timestamp ingestion_batch_id:varchar(255)';
const TABLES = {
  patient: ['Patient', 'gender:varchar(50) birth_date:date address:jsonb'],
  encounter: ['Encounter', 'encounter_type:varchar(50) start_date:timestamp end_date:timestamp'],
  observation: ['Observation', 'code:varchar(50) code_system:varchar(255) value:numeric unit:varchar(50) effective_date:timestamp'],
  diagnosis: ['Condition', 'code:varchar(50) code_system:varchar(255) onset_date:date'],
  procedure: ['Procedure', 'code:varchar(50) performed_date:timestamp'],
  immunization: ['Immunization', 'vaccine_code:varchar(50) occurrence_date:timestamp'],
  medication: ['MedicationStatement', 'medication_code:varchar(50) prescribed_date:timestamp'],
  allergy: ['AllergyIntolerance', 'substance:varchar(255) reaction:varchar(255) severity:varchar(50)']
};

test('clinical tables have the EMR column shape', { skip }, async (t) => {
  const pool = await testDb(t);
  for (const [table, [resource, extra]] of Object.entries(TABLES)) {
    const { rows } = await pool.query(
      `select column_name as name, data_type as type, character_maximum_length as len, is_nullable as nullable, column_default as def
       from information_schema.columns where table_schema = current_schema() and table_name = $1 order by ordinal_position`,
      [table]
    );
    const shape = rows.map((c) => {
      const type = c.type.replace('character varying', 'varchar').replace('timestamp without time zone', 'timestamp');
      // the id primary key is not null in every table, so it is not marked
      return `${c.name}:${type}${c.len ? `(${c.len})` : ''}${c.nullable === 'NO' && c.name !== 'id' ? '!' : ''}`;
    }).join(' ');
    assert.equal(shape, `${COMMON_START} ${extra} ${COMMON_END}`, table);
    assert.ok(rows[2].def.startsWith(`'${resource}'`), `${table} default resource type`);
  }
});
