function stripCodeFences(text) {
  const value = String(text || '').trim();
  const fenced = value.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  return (fenced?.[1] || value).trim();
}

function sanitizeGeneratedSql(sql) {
  let value = stripCodeFences(sql)
    .replace(/^SQL\s*(?:Query|Statement)?\s*:\s*/i, '')
    .trim();
  const statementStart = value.match(/\b(WITH|SELECT)\b/i);
  if (statementStart && statementStart.index > 0) {
    value = value.slice(statementStart.index).trim();
  }
  return value.replace(/;+\s*$/g, '').trim();
}

function validateGeneratedSql(sql, schemaName = process.env.ORACLE_USER || 'PG') {
  const normalized = sanitizeGeneratedSql(sql);
  if (!normalized) {
    return { ok: false, reason: 'No SQL generated.' };
  }
  if (!/^(SELECT|WITH)\b/i.test(normalized)) {
    return { ok: false, reason: 'Only SELECT or WITH statements are allowed.' };
  }
  if (/[;]|\-\-|\/\*|\*\//.test(normalized)) {
    return { ok: false, reason: 'Comments and multiple statements are not allowed.' };
  }
  if (/\b(INSERT|UPDATE|DELETE|MERGE|ALTER|DROP|TRUNCATE|GRANT|REVOKE|CREATE|DECLARE|BEGIN|COMMIT|ROLLBACK|CALL|EXECUTE|FUNCTION|PROCEDURE)\b/i.test(normalized)) {
    return { ok: false, reason: 'Write operations and PL/SQL are not allowed.' };
  }
  if (/\b(DBMS_|UTL_|SYS\s*\.|DBA_|ALL_|USER_|V\$)|@/i.test(normalized)) {
    return { ok: false, reason: 'System packages and metadata views are not allowed.' };
  }

  const schema = String(schemaName).trim().toUpperCase();
  const fromJoinRegex = /\b(?:from|join)\s+((?:"[^"]+"|[A-Za-z][A-Za-z0-9_$#]*)(?:\s*\.\s*(?:"[^"]+"|[A-Za-z][A-Za-z0-9_$#]*))?)/gi;
  let match;
  while ((match = fromJoinRegex.exec(normalized)) !== null) {
    const identifier = match[1].replace(/\s+/g, '');
    const parts = identifier.split('.');
    if (parts.length > 1) {
      const owner = parts[0].replace(/"/g, '').toUpperCase();
      if (owner && owner !== schema) {
        return { ok: false, reason: `Query referenced unsupported schema: ${owner}` };
      }
    }
  }

  return { ok: true, sql: normalized };
}

module.exports = { validateGeneratedSql };
