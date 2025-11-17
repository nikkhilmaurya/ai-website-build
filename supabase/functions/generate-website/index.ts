import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let body;
    try {
      const text = await req.text();
      body = JSON.parse(text);
    } catch (parseError) {
      console.error("Failed to parse request body:", parseError);
      return new Response(
        JSON.stringify({ error: "Invalid request body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { prompt } = body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return new Response(
        JSON.stringify({ error: "Prompt is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Generating website for prompt:", prompt);

    const systemPrompt = `You are an expert web designer and developer. Create a stunning, production-ready single-page HTML website based on the user's description.

DESIGN PRIORITIES (MOST IMPORTANT):
- Make it VISUALLY STUNNING with beautiful colors, gradients, and modern design
- Use elegant typography with proper hierarchy and spacing
- Add smooth animations and transitions for a premium feel
- Create a clean, professional layout with proper white space
- Make it fully responsive and mobile-friendly
- Use modern design trends (glassmorphism, subtle shadows, smooth corners)
- Ensure high contrast and readability

TECHNICAL REQUIREMENTS:
- Return ONLY valid HTML5 code (no explanations, no markdown)
- Start with <!DOCTYPE html>
- Include all CSS in <style> tag in <head>
- Include all JavaScript in <script> tag at end of <body>
- No external libraries or CDN links
- Self-contained single HTML file

FUNCTIONAL FEATURES:
- Add working login/signup functionality using localStorage
  * Store users in localStorage as 'webforge_users' array: [{email, password, name}]
  * Use sessionStorage 'webforge_session' for active session
  * Simple email validation and 6+ character password
  * Show/hide content based on login state
  * Add logout button that clears session
- Include 2-3 interactive features relevant to the website theme
- Add form validation with user-friendly error messages
- Ensure all functionality actually works (test localStorage/sessionStorage)

CONTENT:
- Make all content relevant and realistic for the requested website type
- Use appropriate placeholder text and example data
- Create a cohesive theme throughout the design

Remember: BEAUTIFUL DESIGN FIRST, then add functionality. The website should look amazing!`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "Failed to generate website" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    let htmlContent = data.choices?.[0]?.message?.content || "";

    // Clean up the response - remove markdown code blocks if present
    htmlContent = htmlContent
      .replace(/```html\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    console.log("Website generated successfully");

    return new Response(
      JSON.stringify({ html: htmlContent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-website function:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
