/**
 * Yodlee Authentication Service
 * Handles user registration, access token generation, and token management
 */

const YODLEE_API_BASE_URL = process.env.YODLEE_API_BASE_URL || 'https://sandbox.api.yodlee.com/ysl';
const YODLEE_CLIENT_ID = process.env.YODLEE_CLIENT_ID;
const YODLEE_SECRET = process.env.YODLEE_SECRET;
const YODLEE_ADMIN_LOGIN_NAME = process.env.YODLEE_ADMIN_LOGIN_NAME;
const YODLEE_ENV = process.env.YODLEE_ENV || 'sandbox';
const YODLEE_SANDBOX_USER = process.env.YODLEE_SANDBOX_USER || 'sbMemUser1';

interface YodleeAuthResponse {
  token: {
    accessToken: string;
    issuedAt: string;
    expiresIn: number;
  };
}

interface YodleeUserResponse {
  user: {
    id: number;
    loginName: string;
    name?: {
      first?: string;
      last?: string;
    };
    email?: string;
    preferences?: {
      currency?: string;
      timeZone?: string;
      dateFormat?: string;
    };
  };
}

/**
 * Generate admin access token using client credentials
 * Used for administrative operations like user registration
 */
export async function generateAdminAccessToken(): Promise<string> {
  try {
    if (!YODLEE_ADMIN_LOGIN_NAME) {
      throw new Error('YODLEE_ADMIN_LOGIN_NAME environment variable is required');
    }

    const response = await fetch(`${YODLEE_API_BASE_URL}/auth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Api-Version': '1.1',
        'loginName': YODLEE_ADMIN_LOGIN_NAME,
      },
      body: new URLSearchParams({
        clientId: YODLEE_CLIENT_ID || '',
        secret: YODLEE_SECRET || '',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Yodlee admin token error:', errorText);
      throw new Error(`Failed to generate admin token: ${response.status} ${errorText}`);
    }

    const data: YodleeAuthResponse = await response.json();
    return data.token.accessToken;
  } catch (error: any) {
    console.error('Error generating admin access token:', error);
    throw error;
  }
}

/**
 * Register a new Yodlee user
 * @param loginName - Unique identifier for the user (email or unique ID)
 * @param email - User's email address
 * @param firstName - User's first name
 * @param lastName - User's last name
 */
export async function registerYodleeUser(
  loginName: string,
  email?: string,
  firstName?: string,
  lastName?: string
): Promise<{ userId: number; loginName: string }> {
  try {
    const adminToken = await generateAdminAccessToken();

    const userPayload: any = {
      user: {
        loginName: loginName,
        email: email,
        name: {
          first: firstName || 'User',
          last: lastName || 'Portfolio',
        },
        preferences: {
          currency: 'USD',
          timeZone: 'PST',
          dateFormat: 'MM/dd/yyyy',
        },
      },
    };

    const response = await fetch(`${YODLEE_API_BASE_URL}/user/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Version': '1.1',
        'Authorization': `Bearer ${adminToken}`,
      },
      body: JSON.stringify(userPayload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Yodlee user registration error:', errorText);

      // Check if user already exists
      if (response.status === 400 && errorText.includes('already exists')) {
        // Return existing user info (we'll need to look it up separately)
        return { userId: 0, loginName }; // Caller should handle this case
      }

      throw new Error(`Failed to register user: ${response.status} ${errorText}`);
    }

    const data: YodleeUserResponse = await response.json();
    return {
      userId: data.user.id,
      loginName: data.user.loginName,
    };
  } catch (error: any) {
    console.error('Error registering Yodlee user:', error);
    throw error;
  }
}

/**
 * Generate user access token
 * This token is used for all user-specific operations including FastLink
 * @param loginName - The user's login name (must be a registered user)
 */
export async function generateUserAccessToken(loginName: string): Promise<string> {
  try {
    // For user tokens, DO NOT include Authorization header
    // Just use the user's loginName, clientId, and secret
    const response = await fetch(`${YODLEE_API_BASE_URL}/auth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Api-Version': '1.1',
        'loginName': loginName,
      },
      body: new URLSearchParams({
        clientId: YODLEE_CLIENT_ID || '',
        secret: YODLEE_SECRET || '',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Yodlee user token error:', errorText);
      throw new Error(`Failed to generate user token: ${response.status} ${errorText}`);
    }

    const data: YodleeAuthResponse = await response.json();
    return data.token.accessToken;
  } catch (error: any) {
    console.error('Error generating user access token:', error);
    throw error;
  }
}

/**
 * Get or create Yodlee user and return access token
 * This is a convenience function that handles both registration and token generation
 * In sandbox environment, uses pre-registered test users instead of creating new ones
 * @param loginName - Unique identifier for the user (ignored in sandbox)
 * @param email - User's email
 * @param firstName - User's first name
 * @param lastName - User's last name
 */
export async function getOrCreateUserToken(
  loginName: string,
  email?: string,
  firstName?: string,
  lastName?: string
): Promise<{ accessToken: string; userId: number; loginName: string }> {
  try {
    const isSandbox = (YODLEE_ENV || 'sandbox').toLowerCase().trim() === 'sandbox';

    console.log('=== Yodlee Auth Debug ===');
    console.log('YODLEE_ENV:', YODLEE_ENV);
    console.log('Is Sandbox:', isSandbox);
    console.log('YODLEE_SANDBOX_USER:', YODLEE_SANDBOX_USER);
    console.log('========================');

    let effectiveLoginName: string;
    let userInfo: { userId: number; loginName: string };

    if (isSandbox) {
      // SANDBOX MODE: Skip registration entirely, use pre-registered test user
      console.log('✓ Sandbox mode detected: Skipping user registration');
      console.log('✓ Using pre-registered test user:', YODLEE_SANDBOX_USER);
      effectiveLoginName = YODLEE_SANDBOX_USER;
      userInfo = { userId: 0, loginName: effectiveLoginName };
    } else {
      // PRODUCTION MODE: Register new user or use existing one
      console.log('Production mode: Attempting user registration');
      try {
        userInfo = await registerYodleeUser(loginName, email, firstName, lastName);
        effectiveLoginName = userInfo.loginName;
        console.log('User registered successfully:', effectiveLoginName);
      } catch (error: any) {
        console.log('User registration failed, using provided loginName:', error.message);
        effectiveLoginName = loginName;
        userInfo = { userId: 0, loginName: effectiveLoginName };
      }
    }

    // Generate access token for this user
    console.log('Generating user access token for:', effectiveLoginName);
    const accessToken = await generateUserAccessToken(effectiveLoginName);
    console.log('✓ User access token generated successfully');

    return {
      accessToken,
      userId: userInfo.userId,
      loginName: effectiveLoginName,
    };
  } catch (error: any) {
    console.error('❌ Error in getOrCreateUserToken:', error);

    // Provide helpful error message for sandbox pre-registered user issues
    const isSandboxEnv = (YODLEE_ENV || 'sandbox').toLowerCase().trim() === 'sandbox';
    if (isSandboxEnv && error.message?.includes('pre-registered')) {
      const helpfulError = new Error(
        `The sandbox test user "${YODLEE_SANDBOX_USER}" is not valid for your Yodlee account.\n\n` +
        `To fix this:\n` +
        `1. Log in to your Yodlee Developer Dashboard: https://developer.yodlee.com/\n` +
        `2. Navigate to "Test Users" section\n` +
        `3. Copy the exact loginName of one of your pre-registered test users\n` +
        `4. Add it to your .env.local file:\n` +
        `   YODLEE_SANDBOX_USER=<your_test_user_loginName>\n` +
        `5. Restart your dev server\n\n` +
        `Original error: ${error.message}`
      );
      throw helpfulError;
    }

    throw error;
  }
}

/**
 * Validate if a token is still valid
 * Yodlee tokens typically expire after 30 minutes
 */
export function isTokenExpired(issuedAt: string, expiresIn: number): boolean {
  const issued = new Date(issuedAt).getTime();
  const now = Date.now();
  const expiresAt = issued + (expiresIn * 1000);

  // Add 60 second buffer
  return now >= (expiresAt - 60000);
}

/**
 * Revoke a user access token
 * @param accessToken - The token to revoke
 */
export async function revokeAccessToken(accessToken: string): Promise<void> {
  try {
    const response = await fetch(`${YODLEE_API_BASE_URL}/auth/token`, {
      method: 'DELETE',
      headers: {
        'Api-Version': '1.1',
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Yodlee token revocation error:', errorText);
      throw new Error(`Failed to revoke token: ${response.status}`);
    }

    console.log('Token revoked successfully');
  } catch (error: any) {
    console.error('Error revoking access token:', error);
    throw error;
  }
}
