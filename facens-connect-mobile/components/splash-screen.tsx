import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export function SplashScreen() {
  return (
    <LinearGradient colors={['#0f3b99', '#2463eb', '#1a8aed']} style={styles.container}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>FC</Text>
        <View style={styles.accent} />
      </View>
      <Text style={styles.title}>FACENS Connect</Text>
      <Text style={styles.subtitle}>Seu campus mais vivo no celular</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  badge: {
    width: 90,
    height: 90,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badgeText: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 1,
  },
  accent: {
    position: 'absolute',
    right: -12,
    bottom: -12,
    width: 32,
    height: 32,
    borderRadius: 18,
    backgroundColor: 'rgba(245,158,11,0.95)',
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 15,
    fontWeight: '500',
  },
});
