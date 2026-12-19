import { StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import brand from "../src/brand.json"
import Svg, { Path } from 'react-native-svg'

// Original Orbito mark from Frontend/public/orbito-icon.svg.
export default function Welcome() {
  return (
    <SafeAreaView style={styles.screen}>
      <Svg width={68} height={68} viewBox={brand.viewBox} fill={brand.light.primary}>
        {brand.paths.map(d => <Path key={d} d={d} />)}
      </Svg>
      <Text accessibilityRole="header" style={styles.title}>Orbito</Text>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.light.canvas },
  title: { marginTop: 16, fontSize: 32, fontWeight: '600', color: brand.light['text-primary'] },
})
