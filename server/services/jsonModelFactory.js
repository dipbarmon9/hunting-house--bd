const bcrypt = require('bcryptjs');
const { isJsonStorageActive } = require('../config/db');
const { loadJsonDb, saveJsonDb, generateObjectId } = require('./jsonDb');

const RELATIONS = {
  users: {
    savedProperties: 'properties'
  },
  properties: {
    ownerId: 'users',
    verifiedBy: 'users',
    'duplicateFlag.matchedPropertyId': 'properties'
  },
  visits: {
    tenantId: 'users',
    ownerId: 'users',
    propertyId: 'properties'
  },
  complaints: {
    userId: 'users',
    propertyId: 'properties'
  }
};

function getByPath(obj, pathStr) {
  if (!obj || !pathStr) return undefined;
  return String(pathStr)
    .split('.')
    .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function setByPath(obj, pathStr, value) {
  const parts = String(pathStr).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function matchCondition(docVal, cond) {
  if (cond instanceof RegExp) {
    if (Array.isArray(docVal)) return docVal.some((v) => cond.test(String(v)));
    return cond.test(String(docVal ?? ''));
  }

  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
    const keys = Object.keys(cond);
    const hasOperator = keys.some((k) => k.startsWith('$'));
    if (hasOperator) {
      if (cond.$regex !== undefined) {
        const re =
          cond.$regex instanceof RegExp
            ? cond.$regex
            : new RegExp(cond.$regex, cond.$options || '');
        if (!matchCondition(docVal, re)) return false;
      }
      if (cond.$in !== undefined) {
        const arr = Array.isArray(cond.$in) ? cond.$in.map(String) : [];
        if (Array.isArray(docVal)) {
          if (!docVal.some((v) => arr.includes(String(v)))) return false;
        } else if (!arr.includes(String(docVal))) {
          return false;
        }
      }
      if (cond.$nin !== undefined) {
        const arr = Array.isArray(cond.$nin) ? cond.$nin.map(String) : [];
        if (arr.includes(String(docVal))) return false;
      }
      if (cond.$ne !== undefined) {
        if (docVal === cond.$ne || (docVal != null && cond.$ne != null && String(docVal) === String(cond.$ne))) {
          return false;
        }
      }
      if (cond.$gte !== undefined && !(Number(docVal) >= Number(cond.$gte))) return false;
      if (cond.$lte !== undefined && !(Number(docVal) <= Number(cond.$lte))) return false;
      if (cond.$gt !== undefined && !(Number(docVal) > Number(cond.$gt))) return false;
      if (cond.$lt !== undefined && !(Number(docVal) < Number(cond.$lt))) return false;
      return true;
    }
  }

  if (Array.isArray(docVal)) {
    return docVal.some((v) => String(v) === String(cond));
  }
  if (cond === null) return docVal === null || docVal === undefined;
  return String(docVal) === String(cond);
}

function matchesFilter(doc, filter) {
  if (!filter || typeof filter !== 'object') return true;

  for (const [key, value] of Object.entries(filter)) {
    if (key === '$and') {
      if (!Array.isArray(value) || !value.every((sub) => matchesFilter(doc, sub))) {
        return false;
      }
      continue;
    }
    if (key === '$or') {
      if (!Array.isArray(value) || !value.some((sub) => matchesFilter(doc, sub))) {
        return false;
      }
      continue;
    }
    const docVal = getByPath(doc, key);
    if (!matchCondition(docVal, value)) {
      return false;
    }
  }
  return true;
}

function applySelect(rawDoc, collectionName, selectSpec) {
  const clone = { ...rawDoc };
  let includePassword = false;
  let fields = null;
  let excludeMode = false;

  if (selectSpec) {
    if (typeof selectSpec === 'string') {
      const tokens = selectSpec.trim().split(/\s+/).filter(Boolean);
      if (tokens.includes('+password')) includePassword = true;
      const explicitTokens = tokens.filter((t) => !t.startsWith('+'));
      if (explicitTokens.length > 0) {
        excludeMode = explicitTokens.every((t) => t.startsWith('-'));
        fields = explicitTokens.map((t) => t.replace(/^-/, ''));
      }
    } else if (typeof selectSpec === 'object') {
      const entries = Object.entries(selectSpec);
      if (entries.length > 0) {
        excludeMode = entries.every(([, v]) => !v);
        fields = entries.map(([k]) => k);
      }
    }
  }

  let result;
  if (fields && fields.length > 0) {
    if (excludeMode) {
      result = { ...clone };
      fields.forEach((f) => delete result[f]);
    } else {
      result = { _id: clone._id };
      fields.forEach((f) => {
        if (clone[f] !== undefined) result[f] = clone[f];
      });
    }
  } else {
    result = clone;
  }

  if (collectionName === 'users' && !includePassword) {
    delete result.password;
  }
  return result;
}

function populateRecord(record, collectionName, populateQueue, db) {
  if (!record || !populateQueue.length) return record;
  const relMap = RELATIONS[collectionName] || {};
  const out = { ...record };

  for (const popSpec of populateQueue) {
    const spec =
      typeof popSpec === 'string'
        ? { path: popSpec, select: '' }
        : { ...popSpec };

    const targetCollection = relMap[spec.path];
    if (!targetCollection) continue;

    const targetDocs = db[targetCollection] || [];
    const currentVal = out[spec.path];

    if (Array.isArray(currentVal)) {
      let resolved = currentVal
        .map((id) => targetDocs.find((d) => String(d._id) === String(id)))
        .filter(Boolean);
      if (spec.match) {
        resolved = resolved.filter((d) => matchesFilter(d, spec.match));
      }
      resolved = resolved.map((d) => {
        let item = applySelect(d, targetCollection, spec.select);
        if (spec.populate) {
          item = populateRecord(item, targetCollection, [spec.populate], db);
        }
        return item;
      });
      out[spec.path] = resolved;
    } else if (currentVal) {
      const found = targetDocs.find((d) => String(d._id) === String(currentVal));
      if (found) {
        let item = applySelect(found, targetCollection, spec.select);
        if (spec.populate) {
          item = populateRecord(item, targetCollection, [spec.populate], db);
        }
        out[spec.path] = item;
      } else {
        out[spec.path] = null;
      }
    }
  }

  return out;
}

function createDocumentInstance(collectionName, rawRecord, isLean = false, includePassword = false) {
  if (!rawRecord) return null;
  if (isLean) {
    return applySelect(rawRecord, collectionName, includePassword ? '+password' : null);
  }

  const record = JSON.parse(JSON.stringify(rawRecord));

  if (collectionName === 'users' && !includePassword) {
    Object.defineProperty(record, '_hiddenPassword', {
      value: rawRecord.password,
      enumerable: false,
      writable: true
    });
    delete record.password;
  }

  Object.defineProperty(record, 'toObject', {
    enumerable: false,
    value: () => ({ ...record })
  });

  if (collectionName === 'users') {
    Object.defineProperty(record, 'comparePassword', {
      enumerable: false,
      value: async (candidate) => {
        const storedHash = record.password || record._hiddenPassword || '';
        return bcrypt.compare(String(candidate || ''), storedHash);
      }
    });

    Object.defineProperty(record, 'toSafeObject', {
      enumerable: false,
      value: () => ({
        id: record._id,
        name: record.name,
        fullName: record.name,
        email: record.email,
        phone: record.phone,
        role: record.role,
        address: record.address,
        status: record.status,
        savedProperties: record.savedProperties || [],
        createdAt: record.createdAt,
        updatedAt: record.updatedAt
      })
    });
  }

  Object.defineProperty(record, 'save', {
    enumerable: false,
    value: async () => {
      const db = loadJsonDb();
      const idx = db[collectionName].findIndex((d) => String(d._id) === String(record._id));
      const existing = idx >= 0 ? db[collectionName][idx] : {};
      const toStore = {
        ...existing,
        ...record,
        updatedAt: new Date().toISOString()
      };

      if (collectionName === 'users') {
        const candidatePass = record.password || record._hiddenPassword || existing.password;
        if (candidatePass && !/^\$2[aby]\$\d{2}\$/.test(String(candidatePass))) {
          const salt = await bcrypt.genSalt(10);
          toStore.password = await bcrypt.hash(String(candidatePass), salt);
        } else {
          toStore.password = candidatePass;
        }
        record._hiddenPassword = toStore.password;
      }

      if (idx >= 0) {
        db[collectionName][idx] = toStore;
      } else {
        db[collectionName].push(toStore);
      }
      saveJsonDb(db);
      return record;
    }
  });

  Object.defineProperty(record, 'deleteOne', {
    enumerable: false,
    value: async () => {
      const db = loadJsonDb();
      db[collectionName] = db[collectionName].filter((d) => String(d._id) !== String(record._id));
      saveJsonDb(db);
      return { deletedCount: 1 };
    }
  });

  return record;
}

class JsonQuery {
  constructor(executor) {
    this._executor = executor;
    this._populates = [];
    this._selectSpec = null;
    this._sortSpec = null;
    this._limitCount = null;
    this._lean = false;
  }

  populate(pathOrObj, selectStr) {
    if (typeof pathOrObj === 'string') {
      this._populates.push({ path: pathOrObj, select: selectStr || '' });
    } else if (pathOrObj && typeof pathOrObj === 'object') {
      this._populates.push(pathOrObj);
    }
    return this;
  }

  select(spec) {
    this._selectSpec = spec;
    return this;
  }

  sort(spec) {
    this._sortSpec = spec;
    return this;
  }

  limit(n) {
    this._limitCount = Number(n);
    return this;
  }

  lean() {
    this._lean = true;
    return this;
  }

  exec() {
    return Promise.resolve().then(() => this._executor(this));
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }

  catch(reject) {
    return this.exec().catch(reject);
  }
}

function applyDefaults(collectionName, payload) {
  const now = new Date().toISOString();
  const base = {
    _id: payload._id || generateObjectId(),
    ...payload,
    createdAt: payload.createdAt || now,
    updatedAt: now
  };

  if (collectionName === 'users') {
    base.email = String(base.email || '').trim().toLowerCase();
    base.name = String(base.name || '').trim();
    base.phone = String(base.phone || '').trim();
    base.address = String(base.address || '').trim();
    base.role = base.role || 'tenant';
    base.status = base.status || 'active';
    base.savedProperties = Array.isArray(base.savedProperties) ? base.savedProperties : [];
  } else if (collectionName === 'properties') {
    base.verificationStatus = base.verificationStatus || 'pending';
    base.serviceCharge = Number(base.serviceCharge ?? 0);
    base.utilitiesEstimate = Number(base.utilitiesEstimate ?? 0);
    base.gasType = base.gasType || 'Titas Pipeline';
    base.advanceMonths = Number(base.advanceMonths ?? 2);
    base.floor = base.floor || '';
    base.verificationNotes = base.verificationNotes || '';
    base.verifiedBy = base.verifiedBy || null;
    base.verifiedAt = base.verifiedAt || null;
    base.isAvailable = base.isAvailable !== false;
    base.facilities = Array.isArray(base.facilities) ? base.facilities : [];
    base.images = Array.isArray(base.images) ? base.images : [];
    base.duplicateFlag = base.duplicateFlag || {
      isFlagged: false,
      confidence: 0,
      reasons: [],
      matchedPropertyId: null
    };
  } else if (collectionName === 'visits') {
    base.status = base.status || 'pending';
    base.visitType = base.visitType || 'Physical Visit';
    base.notes = base.notes || '';
  } else if (collectionName === 'complaints') {
    base.category = base.category || 'Other';
    base.status = base.status || 'open';
    base.adminResponse = base.adminResponse || '';
    base.propertyId = base.propertyId || null;
  }
  return base;
}

function createJsonCollectionAdapter(collectionName) {
  function runSort(rows, sortSpec) {
    if (!sortSpec || typeof sortSpec !== 'object') return rows;
    const entries = Object.entries(sortSpec);
    if (!entries.length) return rows;

    return [...rows].sort((a, b) => {
      for (const [field, dir] of entries) {
        const va = getByPath(a, field);
        const vb = getByPath(b, field);
        if (va === vb) continue;
        if (va === undefined || va === null) return dir === -1 ? 1 : -1;
        if (vb === undefined || vb === null) return dir === -1 ? -1 : 1;
        if (va < vb) return dir === -1 ? 1 : -1;
        if (va > vb) return dir === -1 ? -1 : 1;
      }
      return 0;
    });
  }

  function finalizeSingle(row, q, db) {
    if (!row) return null;
    const includePassword =
      typeof q._selectSpec === 'string' && q._selectSpec.includes('+password');
    let processed = applySelect(row, collectionName, q._selectSpec);
    processed = populateRecord(processed, collectionName, q._populates, db);
    return createDocumentInstance(collectionName, processed, q._lean, includePassword);
  }

  return {
    find(filter = {}, projection = null) {
      const query = new JsonQuery((q) => {
        const db = loadJsonDb();
        let rows = (db[collectionName] || []).filter((doc) => matchesFilter(doc, filter));
        if (q._sortSpec) rows = runSort(rows, q._sortSpec);
        if (q._limitCount && q._limitCount > 0) rows = rows.slice(0, q._limitCount);

        const effectiveSelect = q._selectSpec || projection;
        const includePassword =
          typeof effectiveSelect === 'string' && effectiveSelect.includes('+password');

        return rows.map((row) => {
          let processed = applySelect(row, collectionName, effectiveSelect);
          processed = populateRecord(processed, collectionName, q._populates, db);
          return createDocumentInstance(collectionName, processed, q._lean, includePassword);
        });
      });
      return query;
    },

    findOne(filter = {}) {
      return new JsonQuery((q) => {
        const db = loadJsonDb();
        let rows = (db[collectionName] || []).filter((doc) => matchesFilter(doc, filter));
        if (q._sortSpec) rows = runSort(rows, q._sortSpec);
        return finalizeSingle(rows[0] || null, q, db);
      });
    },

    findById(id) {
      return new JsonQuery((q) => {
        if (!id) return null;
        const db = loadJsonDb();
        const found = (db[collectionName] || []).find((doc) => String(doc._id) === String(id));
        return finalizeSingle(found || null, q, db);
      });
    },

    async countDocuments(filter = {}) {
      const db = loadJsonDb();
      return (db[collectionName] || []).filter((doc) => matchesFilter(doc, filter)).length;
    },

    async create(payload) {
      const db = loadJsonDb();
      const record = applyDefaults(collectionName, payload);

      if (collectionName === 'users') {
        const dup = db.users.find((u) => String(u.email).toLowerCase() === record.email);
        if (dup) {
          const err = new Error('An account with this email already exists.');
          err.code = 11000;
          throw err;
        }
        if (record.password && !/^\$2[aby]\$\d{2}\$/.test(String(record.password))) {
          const salt = await bcrypt.genSalt(10);
          record.password = await bcrypt.hash(String(record.password), salt);
        }
      }

      db[collectionName].push(record);
      saveJsonDb(db);
      return createDocumentInstance(collectionName, record, false, false);
    },

    findByIdAndUpdate(id, update = {}, options = {}) {
      return new JsonQuery((q) => {
        const db = loadJsonDb();
        const idx = db[collectionName].findIndex((d) => String(d._id) === String(id));
        if (idx < 0) return null;

        const before = { ...db[collectionName][idx] };
        const updated = { ...before };

        for (const [key, val] of Object.entries(update)) {
          if (key === '$addToSet') {
            for (const [arrField, addVal] of Object.entries(val)) {
              const curArr = Array.isArray(updated[arrField]) ? [...updated[arrField]] : [];
              if (!curArr.some((x) => String(x) === String(addVal))) {
                curArr.push(String(addVal));
              }
              updated[arrField] = curArr;
            }
          } else if (key === '$pull') {
            for (const [arrField, pullVal] of Object.entries(val)) {
              const curArr = Array.isArray(updated[arrField]) ? updated[arrField] : [];
              updated[arrField] = curArr.filter((x) => String(x) !== String(pullVal));
            }
          } else if (key === '$set') {
            Object.entries(val).forEach(([k, v]) => setByPath(updated, k, v));
          } else {
            updated[key] = val;
          }
        }

        updated.updatedAt = new Date().toISOString();
        db[collectionName][idx] = updated;
        saveJsonDb(db);

        const targetRecord = options.new ? updated : before;
        return finalizeSingle(targetRecord, q, db);
      });
    },

    findByIdAndDelete(id) {
      return new JsonQuery((q) => {
        const db = loadJsonDb();
        const idx = db[collectionName].findIndex((d) => String(d._id) === String(id));
        if (idx < 0) return null;
        const removed = db[collectionName].splice(idx, 1)[0];
        saveJsonDb(db);
        return finalizeSingle(removed, q, db);
      });
    },

    async aggregate(pipeline = []) {
      const db = loadJsonDb();
      let rows = [...(db[collectionName] || [])];

      for (const stage of pipeline) {
        if (stage.$match) {
          rows = rows.filter((r) => matchesFilter(r, stage.$match));
        } else if (stage.$group) {
          const { _id: groupExpr, ...accumulators } = stage.$group;
          const buckets = new Map();

          const evalExpr = (doc, expr) => {
            if (typeof expr === 'string' && expr.startsWith('$')) {
              return getByPath(doc, expr.slice(1));
            }
            if (expr && typeof expr === 'object') {
              const out = {};
              for (const [k, v] of Object.entries(expr)) {
                out[k] = evalExpr(doc, v);
              }
              return out;
            }
            return expr;
          };

          for (const doc of rows) {
            const groupIdVal = evalExpr(doc, groupExpr);
            const bucketKey = JSON.stringify(groupIdVal);
            if (!buckets.has(bucketKey)) {
              buckets.set(bucketKey, { _id: groupIdVal, docs: [] });
            }
            buckets.get(bucketKey).docs.push(doc);
          }

          rows = Array.from(buckets.values()).map(({ _id, docs }) => {
            const out = { _id };
            for (const [accField, accSpec] of Object.entries(accumulators)) {
              if (accSpec.$sum !== undefined) {
                if (typeof accSpec.$sum === 'number') {
                  out[accField] = docs.length * accSpec.$sum;
                } else if (accSpec.$sum.$cond) {
                  const [condArr, trueVal, falseVal] = accSpec.$sum.$cond;
                  const eqExpr = condArr.$eq;
                  out[accField] = docs.reduce((acc, d) => {
                    const left =
                      typeof eqExpr[0] === 'string' && eqExpr[0].startsWith('$')
                        ? getByPath(d, eqExpr[0].slice(1))
                        : eqExpr[0];
                    const right = eqExpr[1];
                    return acc + (String(left) === String(right) ? trueVal : falseVal);
                  }, 0);
                }
              } else if (accSpec.$avg !== undefined) {
                const fieldName = String(accSpec.$avg).replace(/^\$/, '');
                const nums = docs.map((d) => Number(getByPath(d, fieldName) || 0));
                out[accField] = nums.length
                  ? nums.reduce((a, b) => a + b, 0) / nums.length
                  : 0;
              } else if (accSpec.$min !== undefined) {
                const fieldName = String(accSpec.$min).replace(/^\$/, '');
                const nums = docs.map((d) => Number(getByPath(d, fieldName) || 0));
                out[accField] = nums.length ? Math.min(...nums) : 0;
              } else if (accSpec.$max !== undefined) {
                const fieldName = String(accSpec.$max).replace(/^\$/, '');
                const nums = docs.map((d) => Number(getByPath(d, fieldName) || 0));
                out[accField] = nums.length ? Math.max(...nums) : 0;
              }
            }
            return out;
          });
        } else if (stage.$sort) {
          rows = runSort(rows, stage.$sort);
        }
      }

      return rows;
    }
  };
}

function createModelProxy(collectionName, mongooseModel) {
  const jsonAdapter = createJsonCollectionAdapter(collectionName);

  return new Proxy(mongooseModel, {
    get(target, prop, receiver) {
      if (isJsonStorageActive() && prop in jsonAdapter) {
        return jsonAdapter[prop];
      }
      return Reflect.get(target, prop, receiver);
    }
  });
}

module.exports = {
  createModelProxy
};
