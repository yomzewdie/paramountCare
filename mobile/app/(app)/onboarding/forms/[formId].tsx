import { useLocalSearchParams } from 'expo-router';
import PcsFormSignScreen from '../../../../src/features/pcsForms/PcsFormSignScreen';

// One PCS form, opened from the PCS Forms step (see PcsFormsScreen).
export default function PcsFormRoute() {
  const { formId } = useLocalSearchParams<{ formId: string }>();
  return <PcsFormSignScreen formId={String(formId ?? '')} />;
}
