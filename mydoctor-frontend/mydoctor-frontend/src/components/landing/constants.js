export const SOLVANE_ASSETS = {
  videoUrl:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261201_153246_e82ad014-d624-4cfb-8c32-fa968f07f47f.mp4',
  posterUrl:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd2ol7oe51mr4n9.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fadf7bc8c-e291-4faa-93f6-582944da24ee.png&w=1920&q=85',
  photoSheetUrl:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261201_094757_95ba2255-48b2-4933-9e86-8adfe7a072ca.png&w=1000&q=85',
};

export const EASE_OUT = [0.16, 1, 0.3, 1];
export const EASE_IO = [0.65, 0, 0.35, 1];

// UI stagger delays in seconds: 1700 + i * 80 ms (1.70s -> 2.34s)
export const getStaggerDelay = (index) => (1700 + index * 80) / 1000;

// Headline 7 word delays in seconds: 1450, 1750, 1950, 2100, 2250, 2450, 2600 ms
export const WORD_DELAYS = [1.45, 1.75, 1.95, 2.1, 2.25, 2.45, 2.6];
