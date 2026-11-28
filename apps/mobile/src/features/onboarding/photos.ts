// Placeholder photos for the signed-out screens (see assets/onboarding/README.md).

// Metro turns each require into an asset id (a number), which expo-image takes as a source.
export const onboardingPhotos = {
  morning: require('../../../assets/onboarding/morning.jpg') as number,
  ootd: require('../../../assets/onboarding/ootd.jpg') as number,
  evening: require('../../../assets/onboarding/evening.jpg') as number,
  selfie: require('../../../assets/onboarding/selfie.jpg') as number,
  food: require('../../../assets/onboarding/food.jpg') as number,
  whereami: require('../../../assets/onboarding/whereami.jpg') as number,
  afternoon: require('../../../assets/onboarding/afternoon.jpg') as number,
  whoamiwith: require('../../../assets/onboarding/whoamiwith.jpg') as number,
  busy: require('../../../assets/onboarding/busy.jpg') as number,
};
export type OnboardingPhoto = keyof typeof onboardingPhotos;

// The Welcome collage only: real photos with no faces (see assets/onboarding/welcome/README.md).
export const welcomePhotos = {
  morning: require('../../../assets/onboarding/welcome/morning.jpg') as number,
  ootd: require('../../../assets/onboarding/welcome/ootd.jpg') as number,
  evening: require('../../../assets/onboarding/welcome/evening.jpg') as number,
  coffee: require('../../../assets/onboarding/welcome/coffee.jpg') as number,
  food: require('../../../assets/onboarding/welcome/food.jpg') as number,
  whereami: require('../../../assets/onboarding/welcome/whereami.jpg') as number,
  afternoon: require('../../../assets/onboarding/welcome/afternoon.jpg') as number,
  whoamiwith: require('../../../assets/onboarding/welcome/whoamiwith.jpg') as number,
  lemonade: require('../../../assets/onboarding/welcome/lemonade.jpg') as number,
};
export type WelcomePhoto = keyof typeof welcomePhotos;
