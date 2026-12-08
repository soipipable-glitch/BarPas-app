import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';

interface AboutModalProps {
  visible: boolean;
  onClose: () => void;
}

export function AboutModal({ visible, onClose }: AboutModalProps) {
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.title}>Om Bar Kompasset</Text>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Luk"
            >
              <Text style={styles.closeText}>Luk</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.sectionTitle}>Sådan virker kompasset</Text>
            <Text style={styles.body}>
              Bar Kompasset bruger din telefons GPS og kompassensor til at finde barer, pubs,
              biergartens og natklubber i nærheden og pege direkte mod den valgte bar.
            </Text>

            <Text style={styles.sectionTitle}>Privatliv & Placering</Text>
            <Text style={styles.body}>
              Din placering bruges kun, mens appen er åben, til at beregne afstand og retning
              lokalt på din enhed samt til at hente barer i dit område. Bar Kompasset gemmer ingen
              placeringshistorik, bruger ingen sporing og sælger ingen data.
            </Text>

            <Text style={styles.sectionTitle}>Kortdata</Text>
            <Text style={styles.body}>
              Sted- og bardata leveres af OpenStreetMap (© OpenStreetMap-bidragydere, ODbL).
            </Text>

            <Text style={styles.version}>Version {version}</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    backgroundColor: '#1B1613',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2E251F',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FAF5EE',
  },
  closeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#2A221D',
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F5A623',
  },
  pressed: {
    opacity: 0.75,
  },
  content: {
    gap: 10,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F5A623',
    marginTop: 4,
  },
  body: {
    fontSize: 14,
    color: '#D6CEC6',
    lineHeight: 20,
  },
  version: {
    marginTop: 10,
    fontSize: 12,
    color: '#A89F96',
  },
});
