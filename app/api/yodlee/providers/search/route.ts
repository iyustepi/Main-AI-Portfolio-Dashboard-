import { NextRequest, NextResponse } from 'next/server';
import { generateAdminAccessToken } from '@/lib/yodlee/auth-service';
import type { YodleeProvidersResponse } from '@/lib/yodlee/types';

const YODLEE_API_BASE_URL = process.env.YODLEE_API_BASE_URL || 'https://sandbox.api.yodlee.com/ysl';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const name = searchParams.get('name') || '';

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: 'Search query must be at least 2 characters' },
        { status: 400 }
      );
    }

    // Generate admin token for provider search
    const adminToken = await generateAdminAccessToken();

    // Search for providers (financial institutions)
    // Filter by investment capability since we're building a portfolio app
    const searchUrl = `${YODLEE_API_BASE_URL}/providers?name=${encodeURIComponent(name)}&capability=INVESTMENT`;

    const response = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${adminToken}`,
        'Api-Version': '1.1',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Yodlee providers search error:', errorText);
      return NextResponse.json(
        { error: 'Failed to search providers', details: errorText },
        { status: response.status }
      );
    }

    const data: YodleeProvidersResponse = await response.json();
    const providers = data.provider || [];

    // Format provider data for frontend consumption
    const formattedProviders = providers.map(provider => ({
      id: provider.id,
      name: provider.name,
      logo: provider.logo,
      favicon: provider.favicon,
      status: provider.status,
      authType: provider.authType,
      baseUrl: provider.baseUrl,
      loginUrl: provider.loginUrl,
    }));

    return NextResponse.json({
      success: true,
      providers: formattedProviders,
      count: formattedProviders.length,
    });
  } catch (error: any) {
    console.error('Error searching providers:', error);

    return NextResponse.json(
      {
        error: 'Failed to search providers',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
