# Rend deux courtes séquences de simulation MuJoCo pour l'épisode 2 (S02, S03, S12) :
#   - EXT_ROBO_mujoco_aloha_bimanuel.mp4      (robot simulé à deux bras, modèle ALOHA)
#   - EXT_ROBO_mujoco_apollo_humanoide.mp4    (humanoïde simulé, modèle Apollo)
# Modèles : MuJoCo Menagerie (google-deepmind/mujoco_menagerie), licence propre à chaque modèle
# (ALOHA : BSD-3 Trossen Robotics ; Apollo : Apache 2.0). Logiciel : MuJoCo (Apache 2.0).
# Les mouvements sont des poses articulaires cinématiques (mj_forward) : une illustration de simulation,
# pas un contrôleur ni le banc RoboDojo d'Anthropic. Aucune physique de préhension n'est simulée.
#
# Usage : python simulations.py <dossier_menagerie> <dossier_sortie>
# Variable MUJOCO_GL : osmesa ou egl sous Linux ; par défaut (glfw) sous Windows.
import os
import sys

import imageio.v2 as imageio
import mujoco
import numpy as np

menagerie, sortie = sys.argv[1], sys.argv[2]
os.makedirs(sortie, exist_ok=True)
L, H, FPS = 1280, 720, 30


def charger(chemin):
    m = mujoco.MjModel.from_xml_path(chemin)
    m.vis.global_.offwidth, m.vis.global_.offheight = L, H
    return m, mujoco.MjData(m)


def joint(m, nom):
    j = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_JOINT, nom)
    return m.jnt_qposadr[j], (m.jnt_range[j] if m.jnt_limited[j] else None)


def clip(fichier, m, d, pose, camera, duree=9.0):
    """pose(t, qpos0) -> qpos ; camera(t) -> (azimuth, elevation, distance, lookat)."""
    mujoco.mj_resetDataKeyframe(m, d, 0)
    q0 = d.qpos.copy()
    rendu = mujoco.Renderer(m, H, L)
    cam = mujoco.MjvCamera()
    images = []
    for i in range(int(duree * FPS)):
        t = i / FPS
        d.qpos[:] = pose(t, q0)
        mujoco.mj_forward(m, d)
        az, el, dist, look = camera(t)
        cam.azimuth, cam.elevation, cam.distance, cam.lookat[:] = az, el, dist, look
        rendu.update_scene(d, camera=cam)
        images.append(rendu.render().copy())
    imageio.mimsave(os.path.join(sortie, fichier), images, fps=FPS, codec="libx264", quality=8, macro_block_size=1)
    # image fixe au milieu de la séquence
    imageio.imwrite(os.path.join(sortie, fichier.replace(".mp4", "_milieu.png")), images[len(images) // 2])
    print("écrit", fichier, len(images), "images")


def lisse(x):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(x, 0, 1))


# --- ALOHA : deux bras qui avancent, ouvrent la pince, se rejoignent -----------------------------
m, d = charger(os.path.join(menagerie, "aloha", "scene.xml"))
adr = {n: joint(m, n)[0] for n in [m.joint(i).name for i in range(m.njnt)]}


def pose_aloha(t, q0):
    q = q0.copy()
    for cote, signe in (("left", 1), ("right", -1)):
        a = lisse(t / 3.0)  # approche
        b = lisse((t - 3.0) / 2.5)  # rapprochement des deux pinces
        c = lisse((t - 6.0) / 2.5)  # retour
        k = a * (1 - c)
        q[adr[f"{cote}/waist"]] = q0[adr[f"{cote}/waist"]] + signe * 0.55 * k * (0.4 + 0.6 * b)
        q[adr[f"{cote}/shoulder"]] = q0[adr[f"{cote}/shoulder"]] + 0.45 * k
        q[adr[f"{cote}/elbow"]] = q0[adr[f"{cote}/elbow"]] - 0.35 * k
        q[adr[f"{cote}/wrist_angle"]] = q0[adr[f"{cote}/wrist_angle"]] + 0.5 * k
        q[adr[f"{cote}/wrist_rotate"]] = q0[adr[f"{cote}/wrist_rotate"]] + signe * 1.2 * lisse((t - 2.0) / 5.0) * (1 - c)
        ouv = 0.03 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 4.5))
        q[adr[f"{cote}/left_finger"]] = q0[adr[f"{cote}/left_finger"]] + ouv
        q[adr[f"{cote}/right_finger"]] = q0[adr[f"{cote}/right_finger"]] + ouv
    return q


clip(
    "EXT_ROBO_mujoco_aloha_bimanuel.mp4",
    m,
    d,
    pose_aloha,
    lambda t: (90 - 28 * lisse(t / 9.0), -28 + 8 * lisse(t / 9.0), 1.35 - 0.2 * lisse(t / 9.0), np.array([0.0, -0.1, 0.22])),
)

# --- APOLLO : humanoïde debout, bras et buste en mouvement, caméra qui tourne ---------------------
m, d = charger(os.path.join(menagerie, "apptronik_apollo", "scene.xml"))
adr = {n: joint(m, n)[0] for n in [m.joint(i).name for i in range(m.njnt)] if n}


def pose_apollo(t, q0):
    q = q0.copy()
    w = 2 * np.pi / 4.5
    for cote, p in (("l", 0.0), ("r", np.pi)):
        k = lisse(t / 1.5)
        q[adr[f"{cote}_shoulder_fe"]] = q0[adr[f"{cote}_shoulder_fe"]] - 1.1 * k * (0.5 + 0.5 * np.sin(w * t + p))
        q[adr[f"{cote}_shoulder_aa"]] = q0[adr[f"{cote}_shoulder_aa"]] + (0.35 if cote == "l" else -0.35) * k
        q[adr[f"{cote}_elbow_fe"]] = q0[adr[f"{cote}_elbow_fe"]] - 1.0 * k * (0.5 + 0.5 * np.sin(w * t + p + 1.0))
        q[adr[f"{cote}_wrist_roll"]] = q0[adr[f"{cote}_wrist_roll"]] + 0.8 * k * np.sin(2 * w * t + p)
    q[adr["torso_yaw"]] = q0[adr["torso_yaw"]] + 0.35 * lisse(t / 1.5) * np.sin(w * t)
    q[adr["neck_yaw"]] = q0[adr["neck_yaw"]] + 0.4 * lisse(t / 1.5) * np.sin(w * t + 0.8)
    return q


clip(
    "EXT_ROBO_mujoco_apollo_humanoide.mp4",
    m,
    d,
    pose_apollo,
    lambda t: (150 + 60 * t / 9.0, -12, 3.0 - 0.5 * lisse(t / 9.0), np.array([0.0, 0.0, 0.85])),
)
