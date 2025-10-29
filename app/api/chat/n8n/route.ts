import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/chat/n8n
 *
 * Sends user messages to n8n AI agent and returns the response.
 * This endpoint acts as a proxy between the frontend and the n8n workflow.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, portfolioContext } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required and must be a string' },
        { status: 400 }
      );
    }

    // Get n8n webhook URL from environment variables
    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;

    if (!n8nWebhookUrl) {
      console.error('N8N_WEBHOOK_URL is not configured in environment variables');
      return NextResponse.json(
        { error: 'AI chat service is not configured. Please contact support.' },
        { status: 500 }
      );
    }

    // Prepare payload for n8n
    const payload = {
      message,
      portfolioContext: portfolioContext || {},
      timestamp: new Date().toISOString(),
    };

    // Call n8n webhook
    const response = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('n8n webhook error:', response.status, errorText);
      return NextResponse.json(
        { error: 'Failed to get response from AI agent. Please try again.' },
        { status: 500 }
      );
    }

    const aiResponse = await response.json();

    // Return the AI response
    return NextResponse.json({
      message: aiResponse.message || aiResponse.response || 'I received your message, but I\'m having trouble formulating a response. Please try again.',
      timestamp: new Date().toISOString(),
    });

  } catch (error: any) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}
