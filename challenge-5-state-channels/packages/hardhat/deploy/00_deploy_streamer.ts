import { HardhatRuntimeEnvironment } from "hardhat/types";
import { DeployFunction } from "hardhat-deploy/types";
import { Streamer } from "../typechain-types";

/**
 
Deploys a contract named "Streamer" using the deployer account*
@param hre HardhatRuntimeEnvironment object.*/
const deployStreamer: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  // 1) Deploy contract Streamer
  const streamerDeployment = await deploy("Streamer", {
    from: deployer,
    args: [],
    log: true,
    autoMine: true,
  });

  // 2) Lấy instance contract sau khi deploy
  const streamer: Streamer = await hre.ethers.getContract("Streamer", deployer);

  // 3) Chuyển ownership sang địa chỉ GURU (địa chỉ burner trên frontend)
  console.log("\n 🤹  Sending ownership to frontend Guru address...\n");

  const tx = await streamer.transferOwnership("0x1de6416c046a2C87A1DE44cB770aC79D02396Bc7"); // <— THAY TẠI ĐÂY !!!
  await tx.wait();

  console.log("       ✅ ownership transferred successfully!\n");
};

export default deployStreamer;

deployStreamer.tags = ["Streamer"];