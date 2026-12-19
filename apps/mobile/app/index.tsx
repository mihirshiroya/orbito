import { StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

// Original Orbito mark from Frontend/public/orbito-icon.svg.
export default function Welcome() {
  return (
    <SafeAreaView style={styles.screen}>
      <Svg width={68} height={68} viewBox="0 0 75 75" fill="#427E87">
        <Path d="M11.8 15.8C17.9 8.3 28.4 1.5 39.4 1.5c4.4 0 8.6 1.3 7.5 4.8-1.4 4.6-8.8 6.5-18.8 7.2-6.9.5-12.1 1-16.3 2.3Z" />
        <Path d="M55.6 7.1c5.6 2.8 9.9 7.1 12 11.6 3.5 7.5-10.4 11.7-22.1 13-9.5 1.1-18.2.7-26.5 1.8-6.5.9-11.7 2-14.6 6.3C3 29.9 10 23.6 21 19.9c9.1-3 21.6-1.9 28.5-6 3.7-2.3 5.9-4.2 6.1-6.8Z" />
        <Path d="M72.5 32.4c1.1 3.5.8 8.1-.6 12.4-1.9 5.9-5.7 8.2-11.8 8.8-7.1.7-14.5-.5-22-.7-10.4-.4-18.5 1.3-22 8.9-4.1-3.4-7.4-7.5-7.4-10.9 0-5 8.9-9 19.8-10.7 8.7-1.4 17.7-.5 26.6-2.1 8.1-1.4 13.8-2.7 17.4-5.7Z" />
        <Path d="M24.8 65.5c2.9-4.7 7.9-7.6 14.5-7.7 7.9-.2 12.3 2.8 19.4 4.6-3.2 5-12.1 8.1-20.3 8.1-6.1 0-11.8-1.6-13.6-5Z" />
      </Svg>
      <Text accessibilityRole="header" style={styles.title}>Orbito</Text>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F9FA' },
  title: { marginTop: 16, fontSize: 32, fontWeight: '600', color: '#243B40' },
})
