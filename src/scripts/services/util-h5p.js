/**
 * Find all field instances by their field name.
 * @param {string} fieldName Field name to look for.
 * @param {object} parent H5P Editor field instance to start looking.
 * @returns {object[]} List of all field instances found.
 */
export const findAllFieldInstancesByName = (fieldName, parent) => {
  let found = [];

  if (parent.field?.name === fieldName) {
    return [parent];
  }
  else if (parent instanceof H5PEditor.List) {
    parent.forEachChild((child) => {
      found = [...found, ...findAllFieldInstancesByName(fieldName, child)];
    });
  }
  else if (parent.children) {
    parent.children.forEach((child) => {
      found = [...found, ...findAllFieldInstancesByName(fieldName, child)];
    });
  }

  return found;
};

/**
 * Find field instance by its field name. Will only return the first match.
 * @param {string} fieldName Field name to look for.
 * @param {object} parent H5P Editor field instance to start looking.
 * @returns {object|boolean} Field instance found or false;
 */
export const findFieldInstanceByName = (fieldName, parent) => {
  if (parent.field?.name === fieldName) {
    return parent;
  }
  else if (parent instanceof H5PEditor.List) {
    let found;
    parent.forEachChild((child) => {
      found = found ?? findFieldInstanceByName(fieldName, child);
    });
    return found;
  }
  else if (parent.children) {
    for (const child of parent.children) {
      const found = findFieldInstanceByName(fieldName, child);
      if (found) {
        return found;
      }
    }
  }

  return false;
};

/**
 * Find a field by name inside parent field.
 * @param {string} fieldName Field name.
 * @param {object} parent Parent field.
 * @returns {object|boolean} Field or false if not found.
 */
export const findFieldByName = (fieldName, parent) => {
  if (!parent || typeof parent !== 'object') {
    return false;
  };

  if (parent.name === fieldName) {
    return parent;
  };

  if (Array.isArray(parent)) {
    for (const child of parent) {
      const found = findFieldByName(fieldName, child);
      if (found) {
        return found;
      }
    }

    return false;
  }

  for (const key of Object.keys(parent)) {
    const value = parent[key];
    if (value && typeof value === 'object') {
      const found = findFieldByName(fieldName, value);
      if (found) {
        return found;
      }
    }
  }

  return false
};
