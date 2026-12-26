const eventImages = {
  'Tech Expo 2026': 'technology-expo.jpg',
  'Global Business Summit': 'business-summit.jpg',
  'Creative Industries Expo': 'creative-expo.jpg',
  'Green Horizons Sustainability Expo': 'e4.jpg',
  'Future of Digital Health Summit': 'e5.jpg',
  'Global Food and Hospitality Expo': 'e6.jpg',
  'International Learning Futures Forum': 'e7.jpg',
  'World Music and Culture Festival': 'e8.jpg',
  'FinTech Forward 2027': 'e9.jpg',
  'Clean Energy Innovation Summit': 'e10.jpg',
  'Global Startup and Investment Summit': 'e11.jpg',
  'Creative Design and Media Expo': 'e12.jpg',
  'Sports Science and Performance Summit': 'e13.jpg',
  'Smart Cities and Mobility Expo': 'e14.jpg',
  'Sustainable Travel and Tourism Forum': 'e15.jpg',
  'Robotics and Automation World': 'e16.jpg',
  'Global Film and Storytelling Festival': 'e17.jpg',
  'Retail and E-Commerce Growth Expo': 'e18.jpg',
  'Urban Agriculture and Food Systems Summit': 'e19.jpg',
  'Higher Education Leaders Congress': 'e20.jpg',
  'Wellness and Mindful Living Expo': 'e21.jpg',
  'Global Gaming and Interactive Media Expo': 'e22.jpg',
  'Cybersecurity Leadership Forum': 'e23.jpg'
};

export function getEventImageUrl(event) {
  const uploadedImage = event?.coverImageUrl
    || event?.coverImage
    || event?.bannerImage
    || event?.bannerUrl
    || event?.imageUrl
    || event?.imageURL
    || event?.image?.url;
  if (typeof uploadedImage === 'string' && uploadedImage.trim()) return uploadedImage.trim();
  const imageName = eventImages[event?.title];
  const image = imageName || event?.image;
  if (typeof image !== 'string' || !image.trim()) return '';
  const normalized = image.trim();
  if (/^(https?:|data:image\/|blob:|\/)/i.test(normalized)) return normalized;
  if (normalized.includes('/')) return `${process.env.PUBLIC_URL}/${normalized}`;
  return `${process.env.PUBLIC_URL}/images/events/${normalized}`;
}
