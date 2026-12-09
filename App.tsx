import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AboutModal } from './src/components/AboutModal';
import { BarInfoCard } from './src/components/BarInfoCard';
import { CompassDial } from './src/components/CompassDial';
import { useBarCompass } from './src/hooks/useBarCompass';
import { formatDistance } from './src/utils/geo';
import { getOpenStatus, getOpenStatusEmoji } from './src/utils/openingHours';

export default function App() {
  const [aboutVisible, setAboutVisible] = useState(false);
  const {
    permissionStatus,
    userCoords,
    headingDegrees,
    bars,
    selectedBar,
    isLoadingBars,
    errorMessage,
    selectBar,
    refreshBars,
    requestPermission,
  } = useBarCompass();

  const nearestBarId = bars[0]?.id ?? null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Bar Kompasset</Text>
            <Text style={styles.subtitle}>Kompas til nærmeste bar</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setAboutVisible(true)}
              style={({ pressed }) => [styles.infoButton, pressed && styles.refreshButtonPressed]}
              accessibilityRole="button"
              accessibilityLabel="Om Bar Kompasset og privatliv"
            >
              <Text style={styles.infoButtonText}>i</Text>
            </Pressable>

            {permissionStatus === 'granted' && (
              <Pressable
                onPress={() => void refreshBars()}
                disabled={isLoadingBars || !userCoords}
                style={({ pressed }) => [
                  styles.refreshButton,
                  (isLoadingBars || !userCoords) && styles.refreshButtonDisabled,
                  pressed && styles.refreshButtonPressed,
                ]}
              >
                {isLoadingBars ? (
                  <ActivityIndicator size="small" color="#F5A623" />
                ) : (
                  <Text style={styles.refreshText}>Opdater</Text>
                )}
              </Pressable>
            )}
          </View>
        </View>

        {/* Permission Denied State */}
        {permissionStatus === 'denied' && (
          <View style={styles.centerState}>
            <Text style={styles.stateTitle}>Placeringstilladelse mangler</Text>
            <Text style={styles.stateBody}>
              Bar Kompasset har brug for adgang til din placering for at finde barer i nærheden og
              pege kompasset i den rigtige retning.
            </Text>
            <Pressable
              onPress={() => void requestPermission()}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
            >
              <Text style={styles.primaryButtonText}>Giv adgang til placering</Text>
            </Pressable>
          </View>
        )}

        {/* Checking Permission State */}
        {permissionStatus === 'checking' && (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#F5A623" />
            <Text style={styles.stateBody}>Beder om adgang til placering...</Text>
          </View>
        )}

        {/* Main Compass View */}
        {permissionStatus === 'granted' && (
          <View style={styles.mainContent}>
            <View style={styles.compassSection}>
              <CompassDial
                headingDegrees={headingDegrees}
                bearingDegrees={selectedBar?.bearingDegrees ?? null}
                distanceMeters={selectedBar?.distanceMeters ?? null}
                barName={selectedBar?.name ?? null}
              />
            </View>

            <View style={styles.infoSection}>
              {errorMessage && !selectedBar ? (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                  <Pressable
                    onPress={() => void refreshBars()}
                    style={styles.retryButton}
                  >
                    <Text style={styles.retryButtonText}>Prøv igen</Text>
                  </Pressable>
                </View>
              ) : selectedBar ? (
                <BarInfoCard
                  bar={selectedBar}
                  isNearest={selectedBar.id === nearestBarId}
                />
              ) : (
                <View style={styles.loadingCard}>
                  <ActivityIndicator size="small" color="#F5A623" />
                  <Text style={styles.loadingText}>
                    {userCoords ? 'Finder barer i nærheden...' : 'Venter på GPS-signal...'}
                  </Text>
                </View>
              )}

              {/* Nearby Bars Strip */}
              {bars.length > 1 && (
                <View style={styles.nearbyWrapper}>
                  <Text style={styles.nearbyTitle}>Andre barer i nærheden</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.nearbyList}
                  >
                    {bars.slice(0, 10).map((bar, index) => {
                      const isSelected = bar.id === selectedBar?.id;
                      const dist = formatDistance(bar.distanceMeters).full;
                      const openEmoji = getOpenStatusEmoji(getOpenStatus(bar.openingHours));
                      return (
                        <Pressable
                          key={bar.id}
                          onPress={() => selectBar(bar.id)}
                          style={({ pressed }) => [
                            styles.nearbyChip,
                            isSelected && styles.nearbyChipSelected,
                            pressed && styles.nearbyChipPressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.nearbyChipName,
                              isSelected && styles.nearbyChipNameSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {index === 0 ? '★ ' : ''}
                            {bar.name}
                          </Text>
                          <Text style={styles.nearbyChipDist}>
                            {openEmoji ? `${openEmoji} ` : ''}
                            {dist}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
      <AboutModal visible={aboutVisible} onClose={() => setAboutVisible(false)} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#110E0C',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FAF5EE',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#A89F96',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1B1613',
    borderWidth: 1,
    borderColor: '#2E251F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#A89F96',
  },
  refreshButton: {
    minWidth: 82,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#1B1613',
    borderWidth: 1,
    borderColor: '#2E251F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButtonDisabled: {
    opacity: 0.5,
  },
  refreshButtonPressed: {
    opacity: 0.75,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F5A623',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 14,
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FAF5EE',
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 15,
    color: '#A89F96',
    textAlign: 'center',
    lineHeight: 22,
  },
  primaryButton: {
    marginTop: 6,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#F5A623',
  },
  primaryButtonPressed: {
    opacity: 0.85,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#110E0C',
  },
  mainContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  compassSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoSection: {
    gap: 14,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#1B1613',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2E251F',
    padding: 20,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#A89F96',
  },
  errorCard: {
    backgroundColor: '#1B1613',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#4A2521',
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 14,
    color: '#FCA5A5',
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#2E251F',
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FAF5EE',
  },
  nearbyWrapper: {
    gap: 8,
  },
  nearbyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A89F96',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  nearbyList: {
    gap: 8,
    paddingRight: 8,
  },
  nearbyChip: {
    maxWidth: 170,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#1B1613',
    borderWidth: 1,
    borderColor: '#2E251F',
  },
  nearbyChipSelected: {
    borderColor: '#F5A623',
    backgroundColor: 'rgba(245, 166, 35, 0.1)',
  },
  nearbyChipPressed: {
    opacity: 0.75,
  },
  nearbyChipName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FAF5EE',
  },
  nearbyChipNameSelected: {
    color: '#FBBF24',
  },
  nearbyChipDist: {
    marginTop: 2,
    fontSize: 12,
    color: '#A89F96',
  },
});
