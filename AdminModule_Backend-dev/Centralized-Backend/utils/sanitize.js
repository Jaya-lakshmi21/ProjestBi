/**
 * Input Sanitization Utility
 *
 * Sanitizes user input to prevent XSS attacks and other security issues.
 * Removes or escapes potentially dangerous characters.
 */

/**
 * Sanitize a string by removing/escaping HTML and script tags
 * @param {string} input - String to sanitize
 * @param {object} options - Sanitization options
 * @returns {string} - Sanitized string
 */
export const sanitizeString = (input, options = {}) => {
  if (typeof input !== 'string') {
    return input;
  }

  const {
    allowHTML = false,
    maxLength = 10000,
    trimWhitespace = true,
    removeScripts = true,
    removeSQLKeywords = false,
  } = options;

  let sanitized = input;

  // Trim whitespace
  if (trimWhitespace) {
    sanitized = sanitized.trim();
  }

  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Remove script tags and event handlers
  if (removeScripts) {
    sanitized = sanitized
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '') // Remove event handlers like onclick, onerror, etc.
      .replace(/<iframe[^>]*>.*?<\/iframe>/gi, '')
      .replace(/<object[^>]*>.*?<\/object>/gi, '')
      .replace(/<embed[^>]*>.*?<\/embed>/gi, '');
  }

  // Remove HTML tags if not allowed
  if (!allowHTML) {
    sanitized = sanitized.replace(/<[^>]+>/g, '');
    // HTML entity decode and escape
    sanitized = sanitized
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&#x2F;/g, '/')
      .replace(/&#96;/g, '`');
  } else {
    // Even if HTML is allowed, escape dangerous tags
    sanitized = sanitized.replace(/<(script|iframe|object|embed|link|style|meta|base)[^>]*>/gi, '');
  }

  // Remove SQL injection keywords if needed
  if (removeSQLKeywords) {
    const sqlKeywords = [
      /(\bUNION\b|\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b|\bCREATE\b|\bALTER\b|\bEXEC\b|\bEXECUTE\b)/gi,
    ];
    sqlKeywords.forEach(keyword => {
      sanitized = sanitized.replace(keyword, '');
    });
  }

  // Remove null bytes and other control characters (except newlines and tabs)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  return sanitized;
};

/**
 * Sanitize an object recursively
 * @param {any} input - Object, array, or primitive to sanitize
 * @param {object} options - Sanitization options
 * @returns {any} - Sanitized object
 */
export const sanitizeInput = (input, options = {}) => {
  // Handle null/undefined
  if (input === null || input === undefined) {
    return input;
  }

  // Handle arrays
  if (Array.isArray(input)) {
    return input.map(item => sanitizeInput(item, options));
  }

  // Handle objects
  if (typeof input === 'object' && input.constructor === Object) {
    const sanitized = {};
    for (const [key, value] of Object.entries(input)) {
      // Sanitize key
      const sanitizedKey = sanitizeString(key, options);
      // Sanitize value
      sanitized[sanitizedKey] = sanitizeInput(value, options);
    }
    return sanitized;
  }

  // Handle strings
  if (typeof input === 'string') {
    return sanitizeString(input, options);
  }

  // Handle numbers, booleans, etc. (no sanitization needed)
  return input;
};

/**
 * Sanitize email (remove dangerous characters but keep email format)
 * @param {string} email - Email to sanitize
 * @returns {string} - Sanitized email
 */
export const sanitizeEmail = email => {
  if (typeof email !== 'string') {
    return email;
  }

  let sanitized = email.trim().toLowerCase();

  // Remove HTML/script tags
  sanitized = sanitized.replace(/<[^>]+>/g, '');

  // Remove control characters except valid email characters
  sanitized = sanitized.replace(/[^\w@.\-+]/g, '');

  return sanitized;
};

/**
 * Sanitize URL
 * @param {string} url - URL to sanitize
 * @returns {string} - Sanitized URL or empty string if invalid
 */
export const sanitizeURL = url => {
  if (typeof url !== 'string') {
    return url;
  }

  let sanitized = url.trim();

  // Remove JavaScript: and data: protocols
  sanitized = sanitized.replace(/^(javascript|data|vbscript):/gi, '');

  // Basic URL validation
  try {
    const urlObj = new URL(sanitized);
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      return '';
    }
    return sanitized;
  } catch {
    // If not a valid URL, just sanitize as string
    return sanitizeString(sanitized, { allowHTML: false });
  }
};

/**
 * Sanitize phone number (keep only digits and +)
 * @param {string} phone - Phone number to sanitize
 * @returns {string} - Sanitized phone number
 */
export const sanitizePhone = phone => {
  if (typeof phone !== 'string') {
    return phone;
  }

  // Keep only digits, spaces, hyphens, parentheses, and +
  return phone.replace(/[^\d\s\-()+]/g, '').trim();
};

/**
 * Sanitize text input (names, descriptions, etc.)
 * @param {string} text - Text to sanitize
 * @returns {string} - Sanitized text
 */
export const sanitizeText = text => {
  return sanitizeString(text, {
    allowHTML: false,
    trimWhitespace: true,
    removeScripts: true,
    maxLength: 10000,
  });
};
