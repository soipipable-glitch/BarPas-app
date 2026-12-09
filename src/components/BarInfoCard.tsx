import React from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BarWithDistance } from '../types/bar';
import { bearingToCardinalDa, formatDistance } from '../utils/geo';
import { getOpenStatus, getOpenStatusEmoji } from '../utils/openingHours';

interface BarInfoCardProps {
  bar: BarWithDistance;
  isNearest: boolean;
}

export function BarInfoCard({ bar, isNearest }: BarInfoCardProps) {
  const distance = formatDistance(bar.distanceMeters);
  const cardinal = bearingToCardinalDa(bar.bearingDegrees);
  const openStatus = getOpenStatus(bar.openingHours);
  const openEmoji = getOpenStatusEmoji(openStatus);

  const handleOpenMaps = async () => {
    const label = encodeURIComponent(bar.name);
    const androidGeoUrl = `geo:${bar.latitude},${bar.longitude}?q=${bar.latitude},${bar.longitude}(${label})`;
    const webFallbackUrl = `https://www.google.com/maps/search/?api=1&query=${bar.latitude},${bar.longitude}`;

    if (Platform.OS === 'android') {
      const canOpen = await Linking.canOpenURL(androidGeoUrl);
      if (canOpen) {
        await Linking.openURL(androidGeoUrl);
        return;
      }
    }
    await Linking.openURL(webFallbackUrl);
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.badgesRow}>
          <View style={[styles.badge, isNearest ? styles.nearestBadge : styles.selectedBadge]}>
            <Text style={[styles.badgeText, isNearest ? styles.nearestBadgeText : styles.selectedBadgeText]}>
              {isNearest ? 'NÆRMESTE BAR' : 'VALGT BAR'}
            </Text>
          </View>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{bar.category}</Text>
          </View>
          {openEmoji ? (
            <View
              style={[
                styles.statusBadge,
                openStatus === 'open' ? styles.statusOpenBadge : styles.statusClosedBadge,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  openStatus === 'open' ? styles.statusOpenText : styles.statusClosedText,
                ]}
              >
                {openEmoji} {openStatus === 'open' ? 'Åben' : 'Lukket'}
              </Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={handleOpenMaps}
          style={({ pressed }) => [styles.mapsButton, pressed && styles.mapsButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Åbn ${bar.name} i kort`}
        >
          <Text style={styles.mapsButtonText}>Åbn i Kort</Text>
        </Pressable>
      </View>

      <Text style={styles.barName} numberOfLines={2}>
        {bar.name}
      </Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaHighlight}>
          {distance.full} væk · mod {cardinal} ({Math.round(bar.bearingDegrees)}°)
        </Text>
      </View>

      {bar.address ? <Text style={styles.subInfo}>{bar.address}</Text> : null}
      {bar.openingHours ? (
        <Text style={styles.subInfo} numberOfLines={1}>
          Åbningstider: {bar.openingHours}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: '#1B1613',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2E251F',
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  nearestBadge: {
    backgroundColor: 'rgba(245, 166, 35, 0.16)',
  },
  selectedBadge: {
    backgroundColor: 'rgba(168, 159, 150, 0.16)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  nearestBadgeText: {
    color: '#F5A623',
  },
  selectedBadgeText: {
    color: '#D6CEC6',
  },
  categoryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#261F1A',
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#A89F96',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusOpenBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
  },
  statusClosedBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusOpenText: {
    color: '#4ADE80',
  },
  statusClosedText: {
    color: '#FCA5A5',
  },
  mapsButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#2A221D',
    borderWidth: 1,
    borderColor: '#3E322B',
  },
  mapsButtonPressed: {
    opacity: 0.75,
  },
  mapsButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FAF5EE',
  },
  barName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FAF5EE',
    lineHeight: 30,
  },
  metaRow: {
    marginTop: 6,
  },
  metaHighlight: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5A623',
  },
  subInfo: {
    marginTop: 6,
    fontSize: 13,
    color: '#A89F96',
  },
});
