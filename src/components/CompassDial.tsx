import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import {
  bearingToCardinalDa,
  formatDistance,
  normalizeAngle,
  shortestAngleDelta,
} from '../utils/geo';

interface CompassDialProps {
  headingDegrees: number | null;
  bearingDegrees: number | null;
  distanceMeters: number | null;
  barName: string | null;
}

const DIAL_SIZE = 300;
const CENTER = DIAL_SIZE / 2;
const OUTER_RADIUS = 136;
const TICK_OUTER = 128;

export function CompassDial({
  headingDegrees,
  bearingDegrees,
  distanceMeters,
  barName,
}: CompassDialProps) {
  const effectiveHeading = headingDegrees ?? 0;
  const hasHeading = headingDegrees !== null;

  const dialRotationRef = useRef(0);
  const needleRotationRef = useRef(0);

  const dialAnim = useRef(new Animated.Value(0)).current;
  const needleAnim = useRef(new Animated.Value(0)).current;

  const targetDialAngle = -effectiveHeading;
  const targetNeedleAngle =
    bearingDegrees !== null ? normalizeAngle(bearingDegrees - effectiveHeading) : 0;

  useEffect(() => {
    const delta = shortestAngleDelta(dialRotationRef.current, targetDialAngle);
    const next = dialRotationRef.current + delta;
    dialRotationRef.current = next;

    Animated.timing(dialAnim, {
      toValue: next,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [targetDialAngle, dialAnim]);

  useEffect(() => {
    const delta = shortestAngleDelta(needleRotationRef.current, targetNeedleAngle);
    const next = needleRotationRef.current + delta;
    needleRotationRef.current = next;

    Animated.timing(needleAnim, {
      toValue: next,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [targetNeedleAngle, needleAnim]);

  const dialRotateStyle = {
    transform: [
      {
        rotate: dialAnim.interpolate({
          inputRange: [-36000, 36000],
          outputRange: ['-36000deg', '36000deg'],
        }),
      },
    ],
  };

  const needleRotateStyle = {
    transform: [
      {
        rotate: needleAnim.interpolate({
          inputRange: [-36000, 36000],
          outputRange: ['-36000deg', '36000deg'],
        }),
      },
    ],
  };

  const relativeAngle =
    bearingDegrees !== null ? Math.abs(shortestAngleDelta(effectiveHeading, bearingDegrees)) : 180;
  const isAligned = bearingDegrees !== null && hasHeading && relativeAngle <= 15;
  const isArrived = distanceMeters !== null && distanceMeters <= 25;

  const formattedDist = distanceMeters !== null ? formatDistance(distanceMeters) : null;
  const cardinal = bearingDegrees !== null ? bearingToCardinalDa(bearingDegrees) : '--';
  const roundedBearing = bearingDegrees !== null ? `${Math.round(bearingDegrees)}°` : '--';

  const accentColor = isArrived ? '#22C55E' : isAligned ? '#FBBF24' : '#F5A623';

  return (
    <View style={styles.wrapper}>
      {/* Fixed top phone-heading marker */}
      <View style={styles.topMarkerContainer}>
        <View style={[styles.topMarker, isAligned && styles.topMarkerAligned]} />
      </View>

      <View style={styles.dialContainer}>
        {/* Rotating compass rose (North, East, South, West) */}
        <Animated.View style={[StyleSheet.absoluteFill, dialRotateStyle]}>
          <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={OUTER_RADIUS}
              stroke="#2E251F"
              strokeWidth={2}
              fill="#171310"
            />
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={96}
              stroke="#261F1A"
              strokeWidth={1}
              strokeDasharray="4 6"
              fill="none"
            />

            {/* Degree ticks every 10 degrees */}
            {Array.from({ length: 36 }).map((_, index) => {
              const deg = index * 10;
              const isMajor = deg % 90 === 0;
              const isMedium = deg % 30 === 0 && !isMajor;
              const innerR = isMajor ? TICK_OUTER - 14 : isMedium ? TICK_OUTER - 10 : TICK_OUTER - 5;
              return (
                <Line
                  key={deg}
                  x1={CENTER}
                  y1={CENTER - TICK_OUTER}
                  x2={CENTER}
                  y2={CENTER - innerR}
                  stroke={deg === 0 ? '#EF4444' : isMajor ? '#A89F96' : '#4A3F37'}
                  strokeWidth={isMajor ? 2.5 : isMedium ? 1.5 : 1}
                  transform={`rotate(${deg} ${CENTER} ${CENTER})`}
                />
              );
            })}

            {/* Danish cardinal labels: N, Ø, S, V */}
            <SvgText
              x={CENTER}
              y={CENTER - 98}
              fill="#EF4444"
              fontSize="16"
              fontWeight="800"
              textAnchor="middle"
            >
              N
            </SvgText>
            <SvgText
              x={CENTER + 102}
              y={CENTER + 6}
              fill="#A89F96"
              fontSize="14"
              fontWeight="700"
              textAnchor="middle"
            >
              Ø
            </SvgText>
            <SvgText
              x={CENTER}
              y={CENTER + 109}
              fill="#A89F96"
              fontSize="14"
              fontWeight="700"
              textAnchor="middle"
            >
              S
            </SvgText>
            <SvgText
              x={CENTER - 102}
              y={CENTER + 6}
              fill="#A89F96"
              fontSize="14"
              fontWeight="700"
              textAnchor="middle"
            >
              V
            </SvgText>
          </Svg>
        </Animated.View>

        {/* Rotating bar-pointer needle */}
        {bearingDegrees !== null && (
          <Animated.View style={[StyleSheet.absoluteFill, needleRotateStyle]}>
            <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
              <G>
                {/* Glow halo when aligned */}
                {isAligned && (
                  <Circle
                    cx={CENTER}
                    cy={CENTER - 118}
                    r={14}
                    fill={accentColor}
                    opacity={0.22}
                  />
                )}
                {/* Main arrow pointing toward the bar */}
                <Polygon
                  points={`${CENTER},${CENTER - 128} ${CENTER - 13},${CENTER - 84} ${CENTER},${CENTER - 92} ${CENTER + 13},${CENTER - 84}`}
                  fill={accentColor}
                />
                {/* Tail counterweight */}
                <Path
                  d={`M ${CENTER - 4} ${CENTER + 84} L ${CENTER + 4} ${CENTER + 84} L ${CENTER} ${CENTER + 106} Z`}
                  fill="#574C43"
                />
              </G>
            </Svg>
          </Animated.View>
        )}

        {/* Center distance & direction hub */}
        <View style={[styles.centerHub, isAligned && styles.centerHubAligned]}>
          {isArrived ? (
            <>
              <Text style={[styles.distanceValue, { color: '#22C55E' }]}>
                {formattedDist?.full}
              </Text>
              <Text style={styles.arrivedLabel}>DU ER FREMME</Text>
            </>
          ) : formattedDist ? (
            <>
              <View style={styles.distanceRow}>
                <Text style={styles.distanceValue}>{formattedDist.value}</Text>
                <Text style={styles.distanceUnit}> {formattedDist.unit}</Text>
              </View>
              <Text style={styles.bearingText}>
                {cardinal} · {roundedBearing}
              </Text>
              {isAligned && <Text style={styles.alignedBadge}>LIGE FREM</Text>}
            </>
          ) : (
            <Text style={styles.waitingText}>{barName ? 'Beregner...' : 'Søger...'}</Text>
          )}
        </View>
      </View>

      {!hasHeading && (
        <Text style={styles.sensorNotice}>
          Kompassensor afventer – peger efter verdensretning
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topMarkerContainer: {
    height: 14,
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  topMarker: {
    width: 4,
    height: 12,
    borderRadius: 2,
    backgroundColor: '#574C43',
  },
  topMarkerAligned: {
    backgroundColor: '#FBBF24',
    height: 14,
  },
  dialContainer: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerHub: {
    width: 144,
    height: 144,
    borderRadius: 72,
    backgroundColor: '#1E1815',
    borderWidth: 2,
    borderColor: '#362B24',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  centerHubAligned: {
    borderColor: '#F5A623',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  distanceValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FAF5EE',
    letterSpacing: -0.5,
  },
  distanceUnit: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F5A623',
  },
  bearingText: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '600',
    color: '#A89F96',
  },
  alignedBadge: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 166, 35, 0.18)',
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  arrivedLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '800',
    color: '#22C55E',
    letterSpacing: 0.8,
  },
  waitingText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#A89F96',
  },
  sensorNotice: {
    marginTop: 10,
    fontSize: 12,
    color: '#A89F96',
  },
});
