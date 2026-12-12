import type { CapacitorConfig } from '@capacitor/cli'

// Native iPhone wrapper for the Crew, Please! prototype (test build, installed from Xcode).
const config: CapacitorConfig = {
  appId: 'ro.crewplease.festival',
  appName: 'Crew, Please!',
  webDir: 'dist',
  backgroundColor: '#050505',
  ios: {
    contentInset: 'never',
    backgroundColor: '#050505',
    scrollEnabled: false,
  },
}

export default config
