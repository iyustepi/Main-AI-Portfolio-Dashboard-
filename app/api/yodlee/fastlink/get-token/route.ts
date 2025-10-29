import { NextRequest, NextResponse } from 'next/server';
import { generateUserAccessToken } from '@/lib/yodlee/auth-service';

const YODLEE_FASTLINK_URL = process.env.YODLEE_FASTLINK_URL || 'https://fl4.preprod.yodlee.com/authenticate/restserver/';
const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // Look up user in Airtable to get Yodlee login name
    const headers = {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}`;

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
    const userRecord = usersList?.records?.[0];

    if (!userRecord) {
      return NextResponse.json(
        { error: 'User not found. Please register first.' },
        { status: 404 }
      );
    }

    const loginName = userRecord.fields.yodlee_login_name;

    if (!loginName) {
      return NextResponse.json(
        { error: 'Yodlee login name not found. Please re-register.' },
        { status: 400 }
      );
    }

    // Generate fresh access token for FastLink
    const accessToken = await generateUserAccessToken(loginName);

    return NextResponse.json({
      success: true,
      accessToken,
      fastLinkUrl: YODLEE_FASTLINK_URL,
      configName: 'Aggregation', // Default config for account aggregation
    });
  } catch (error: any) {
    console.error('Error getting FastLink token:', error);

    return NextResponse.json(
      {
        error: 'Failed to get FastLink token',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
