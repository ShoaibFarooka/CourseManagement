// Ready-made emails for demo users. The admin picks one on the Emails page and can
// edit the subject, heading, message and button text before sending. Text fields can
// use {{name}} and {{email}}, filled in per recipient. ctaPath is appended to the
// client's URL to build the button link.
const emailTemplates = [
    {
        key: "demo-welcome",
        name: "Welcome to the demo",
        description: "For new sign-ups: welcome them and point them to the free demo.",
        subject: "Welcome, {{name}}! Your free demo is ready",
        heading: "Welcome aboard, {{name}}!",
        body: "Thanks for signing up. Your free demo is ready, and the first unit of every course part is unlocked so you can try real exam questions with detailed explanations.\n\nPick a course, choose a part and publisher, and start practising today.",
        ctaText: "Explore the demo",
        ctaPath: "/dashboard/unit-exams",
    },
    {
        key: "demo-follow-up",
        name: "Demo follow-up",
        description: "For users who tried the demo but have not purchased yet.",
        subject: "{{name}}, ready to unlock the full course?",
        heading: "How is your preparation going?",
        body: "Hi {{name}},\n\nWe noticed you have been trying the demo. With full access you get every unit, practice exams that simulate the real exam, review packages and a day-by-day study planner.\n\nRequest access from your dashboard and we will get you set up.",
        ctaText: "Get full access",
        ctaPath: "/dashboard",
    },
    {
        key: "special-offer",
        name: "Special offer",
        description: "A time-limited offer to encourage demo users to purchase.",
        subject: "A special offer for you, {{name}}",
        heading: "Your special offer is here",
        body: "Hi {{name}},\n\nFor a limited time we are offering a special price on full course access. Unlock all units, practice exams and the study planner.\n\nReply to this email or request access from your dashboard to claim it.",
        ctaText: "Claim the offer",
        ctaPath: "/dashboard",
    },
];

module.exports = emailTemplates;
