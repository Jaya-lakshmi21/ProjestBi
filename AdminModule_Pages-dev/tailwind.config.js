/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    corePlugins: {
        preflight: false, // This disables Tailwind's base/reset styles
    },
    theme: {
        screens: {
            'xxs': '360px',    // Very small devices
            'xs': '480px',     // Extra small (mobile)
            'sm': '640px',     // Tablet (7-inch)
            'md': '768px',     // Tablet (10-inch)
            'lg': '1024px',    // Laptop
            'xl': '1280px',    // Desktop
            '2xl': '1536px',   // Large desktop
            '3xl': '1880px',   // Very large screens
        },
    },
};
