import bcrypt from 'bcrypt';

/**
 * Password Security Utility
 * Provides secure password hashing and validation
 */

const SALT_ROUNDS = 10; // Recommended: 10-12 rounds (higher = more secure but slower)

/**
 * Hash a password using bcrypt
 * @param {string} plainPassword - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
export const hashPassword = async plainPassword => {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  if (plainPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long');
  }

  try {
    const hashedPassword = await bcrypt.hash(plainPassword, SALT_ROUNDS);
    return hashedPassword;
  } catch (error) {
    console.error('Password hashing error:', error);
    throw new Error('Failed to hash password');
  }
};

/**
 * Verify a password against a hash
 * @param {string} plainPassword - Plain text password to verify
 * @param {string} hashedPassword - Hashed password from database
 * @returns {Promise<boolean>} - True if password matches
 */
export const verifyPassword = async (plainPassword, hashedPassword) => {
  if (!plainPassword || !hashedPassword) {
    return false;
  }

  try {
    const isMatch = await bcrypt.compare(plainPassword, hashedPassword);
    return isMatch;
  } catch (error) {
    console.error('Password verification error:', error);
    return false;
  }
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {{ valid: boolean, errors: string[] }} - Validation result
 */
export const validatePasswordStrength = password => {
  const errors = [];

  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
    return { valid: false, errors };
  }

  // Minimum length
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  // Maximum length (bcrypt limit)
  if (password.length > 72) {
    errors.push('Password must be less than 72 characters');
  }

  // Check for uppercase letter
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  // Check for lowercase letter
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  // Check for number
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  // Check for special character
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  // Check for common weak passwords
  const commonPasswords = [
    'password',
    'password123',
    '12345678',
    'qwerty123',
    'admin123',
    'welcome123',
  ];
  if (commonPasswords.includes(password.toLowerCase())) {
    errors.push('Password is too common. Please choose a stronger password');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

/**
 * Check if password is already hashed (for migration/compatibility)
 * @param {string} password - Password string to check
 * @returns {boolean} - True if password appears to be a bcrypt hash
 */
export const isPasswordHashed = password => {
  // Bcrypt hashes start with $2a$, $2b$, or $2y$ and are 60 characters long
  const bcryptHashRegex = /^\$2[ayb]\$\d{2}\$[./A-Za-z0-9]{53}$/;
  return bcryptHashRegex.test(password);
};

/**
 * Validate password for update (allows weaker validation for admin changes)
 * @param {string} password - Password to validate
 * @param {boolean} strict - If true, applies strict validation. Default: true
 * @returns {{ valid: boolean, errors: string[] }} - Validation result
 */
export const validatePassword = (password, strict = true) => {
  if (strict) {
    return validatePasswordStrength(password);
  }

  // Loose validation (admin override)
  const errors = [];

  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
    return { valid: false, errors };
  }

  if (password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }

  if (password.length > 72) {
    errors.push('Password must be less than 72 characters');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};
