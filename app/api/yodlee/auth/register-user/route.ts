import { NextRequest, NextResponse } from 'next/server';
import { getOrCreateUserToken } from '@/lib/yodlee/auth-service';

const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';

export async function POST(request: NextRequest) {
  try {
    const { email, firstName, lastName } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // Generate a unique login name for Yodlee (using email as base)
    const loginName = `user_${email.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}`;

    // Register user with Yodlee and get access token
    const yodleeData = await getOrCreateUserToken(
      loginName,
      email,
      firstName,
      lastName
    );

    // Store user in Airtable if not exists
    const headers = {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}`;

    // Check if user already exists in Airtable
    const usersListRes = await fetch(
      `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}?filterByFormula=${encodeURIComponent(`{email}='${email}'`)}`,
      { headers }
    );

    if (!usersListRes.ok) {
      const errorText = await usersListRes.text();
      console.error('Airtable Users query failed:', errorText);
      return NextResponse.json(
        { error: 'Failed to query Airtable users' },
        { status: 502 }
      );
    }

    const usersList = await usersListRes.json();
    let userRecordId: string | null = usersList?.records?.[0]?.id || null;

    if (!userRecordId) {
      // Create new user in Airtable
      const createUserRes = await fetch(
        `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            records: [
              {
                fields: {
                  email,
                  first_name: firstName || 'User',
                  last_name: lastName || 'Portfolio',
                  yodlee_user_id: yodleeData.userId,
                  yodlee_login_name: yodleeData.loginName,
                },
              },
            ],
          }),
        }
      );

      if (!createUserRes.ok) {
        const errorText = await createUserRes.text();
        console.error('Airtable create user failed:', errorText);
        return NextResponse.json(
          { error: 'Failed to create user in Airtable' },
          { status: 502 }
        );
      }

      const created = await createUserRes.json();
      userRecordId = created?.records?.[0]?.id || null;
    } else {
      // Update existing user with Yodlee info if not already set
      const existingUser = usersList.records[0];
      if (!existingUser.fields.yodlee_user_id) {
        await fetch(
          `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}/${userRecordId}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              fields: {
                yodlee_user_id: yodleeData.userId,
                yodlee_login_name: yodleeData.loginName,
              },
            }),
          }
        );
      }
    }

    return NextResponse.json({
      success: true,
      userId: yodleeData.userId,
      loginName: yodleeData.loginName,
      accessToken: yodleeData.accessToken,
      airtableUserId: userRecordId,
    });
  } catch (error: any) {
    console.error('Error registering Yodlee user:', error);

    return NextResponse.json(
      {
        error: 'Failed to register user',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
